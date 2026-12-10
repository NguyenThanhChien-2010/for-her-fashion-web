import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  OutboxStatus,
  PaymentMethod,
  PaymentStatus,
  type Payment,
  Prisma,
  StatusSource,
  SyncType,
  TransactionStatus,
} from "@prisma/client";
import { createHash } from "node:crypto";

import { POSITIVE_INT32_ID_PATTERN } from "../../../common/validators/positive-int32-id";
import { orderPushKey } from "../../orders/outbox/order-outbox-integration.service";
import { PrismaService } from "../../prisma/prisma.service";
import {
  VnpayAttemptRequestDto,
  VnpayMockConfirmRequestDto,
} from "../dto/vnpay-payment.dto";
import { VnpayGatewayClient } from "./vnpay-gateway.client";

export interface VnpayCallbackResult {
  readonly RspCode: string;
  readonly Message: string;
  readonly orderId?: string;
  readonly success?: boolean;
  readonly transactionNo?: string;
}

@Injectable()
export class VnpayPaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: VnpayGatewayClient,
  ) {}

  async createAttempt(
    userId: number,
    orderIdValue: string,
    idempotencyKey: string,
    input: Readonly<VnpayAttemptRequestDto>,
    ipAddress: string,
  ) {
    this.gateway.ensureConfigured();
    const orderId = this.orderId(orderIdValue);
    const txnRef = this.attemptIdentity(orderId, idempotencyKey);
    const claimed = await this.claimAttempt(userId, orderId, txnRef);
    if (!claimed.created && claimed.payment.payUrl) {
      return this.mapAttempt(claimed.payment);
    }
    const paymentUrl = this.gateway.createPaymentUrl({
      amount: this.money(claimed.payment.amount),
      bankCode: input.bankCode,
      expiresAt: claimed.payment.expiresAt!,
      ipAddress,
      locale: input.locale,
      txnRef,
    });
    const payment = await this.prisma.payment.update({
      where: { id: claimed.payment.id },
      data: {
        payUrl: paymentUrl,
        rawResponse: {
          txnRef,
          bankCode: input.bankCode ?? null,
          locale: input.locale,
        },
      },
    });
    return this.mapAttempt(payment);
  }

  async processCallback(
    rawQuery: Readonly<Record<string, unknown>>,
  ): Promise<VnpayCallbackResult> {
    const query = this.stringQuery(rawQuery);
    if (!this.gateway.verifyCallback(query)) {
      return { RspCode: "97", Message: "Invalid signature" };
    }
    const txnRef = query.vnp_TxnRef;
    const amount = this.callbackAmount(query.vnp_Amount);
    if (!txnRef || amount === null) {
      return { RspCode: "99", Message: "Invalid callback data" };
    }
    return this.processVerifiedCallback(query, txnRef, amount);
  }

  async confirmMockPayment(
    userId: number,
    orderIdValue: string,
    idempotencyKey: string,
    input: Readonly<VnpayMockConfirmRequestDto>,
  ): Promise<VnpayCallbackResult> {
    this.gateway.ensureMockEnabled();
    this.validateIdempotencyKey(idempotencyKey);
    const orderId = this.orderId(orderIdValue);
    const payment = await this.prisma.payment.findFirst({
      where: {
        orderId,
        method: PaymentMethod.VNPAY,
        order: { userId },
      },
      orderBy: { id: "desc" },
    });
    if (!payment?.vnpTxnRef) {
      throw new NotFoundException(
        "Chưa có lần thanh toán VNPay cho đơn hàng này.",
      );
    }
    const amount = this.money(payment.amount);
    const query: Record<string, string> = {
      vnp_TxnRef: payment.vnpTxnRef,
      vnp_Amount: String(amount * 100),
      vnp_ResponseCode: "00",
      vnp_TransactionStatus: "00",
      vnp_TransactionNo: input.transactionNo,
      vnp_Mock: "true",
    };
    return this.processVerifiedCallback(query, payment.vnpTxnRef, amount);
  }

  private async processVerifiedCallback(
    query: Readonly<Record<string, string>>,
    txnRef: string,
    amount: number,
  ): Promise<VnpayCallbackResult> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM payments WHERE vnpTxnRef = ${txnRef} FOR UPDATE`,
        );
        const payment = await tx.payment.findUnique({
          where: { vnpTxnRef: txnRef },
          include: { order: true },
        });
        if (!payment) return { RspCode: "01", Message: "Order not found" };
        if (this.money(payment.amount) !== amount) {
          return { RspCode: "04", Message: "Invalid amount" };
        }
        const transactionNo = query.vnp_TransactionNo ?? "";
        const succeeded =
          query.vnp_ResponseCode === "00" &&
          query.vnp_TransactionStatus === "00" &&
          transactionNo.length > 0;
        if (payment.status === TransactionStatus.SUCCEEDED) {
          if (payment.vnpTransactionNo !== transactionNo) {
            return { RspCode: "02", Message: "Order already confirmed" };
          }
          return this.successResponse(payment.orderId, transactionNo);
        }
        const providerTransactionKey = `VNPAY:${transactionNo}`;
        const duplicatedTransaction = transactionNo
          ? await tx.payment.findUnique({
              where: { providerTransactionKey },
              select: { id: true },
            })
          : null;
        if (
          duplicatedTransaction &&
          duplicatedTransaction.id !== payment.id
        ) {
          return { RspCode: "02", Message: "Transaction already used" };
        }
        const now = new Date();
        if (!succeeded) {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: TransactionStatus.FAILED,
              verifiedAt: now,
              rawResponse: this.callbackJson(query),
            },
          });
          return {
            RspCode: "00",
            Message: "Confirm success",
            orderId: String(payment.orderId),
            success: false,
            transactionNo,
          };
        }
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: TransactionStatus.SUCCEEDED,
            vnpTransactionNo: transactionNo,
            providerTransactionKey,
            verifiedAt: now,
            paidAt: now,
            rawResponse: this.callbackJson(query),
          },
        });
        const order = payment.order;
        if (
          order.paymentMethod === PaymentMethod.VNPAY &&
          order.paymentStatus === PaymentStatus.UNPAID &&
          order.status === "AWAITING_PAYMENT"
        ) {
          const changed = await tx.order.updateMany({
            where: {
              id: order.id,
              version: order.version,
              paymentMethod: PaymentMethod.VNPAY,
              paymentStatus: PaymentStatus.UNPAID,
              status: "AWAITING_PAYMENT",
            },
            data: {
              status: "AWAITING_CONFIRMATION",
              paymentStatus: PaymentStatus.PAID,
              paymentExpiresAt: null,
              version: { increment: 1 },
            },
          });
          if (changed.count !== 1) {
            throw new ConflictException("Đơn hàng đã được cập nhật.");
          }
          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              fromStatus: "AWAITING_PAYMENT",
              toStatus: "AWAITING_CONFIRMATION",
              source: StatusSource.SYSTEM,
              note: "VNPay đã xác nhận thanh toán.",
            },
          });
          await this.queueOrder(tx, order.id);
        } else if (
          order.paymentMethod !== PaymentMethod.VNPAY ||
          order.paymentStatus !== PaymentStatus.PAID
        ) {
          await tx.order.update({
            where: { id: order.id },
            data: {
              paymentStatus: PaymentStatus.NEEDS_RECONCILIATION,
              version: { increment: 1 },
            },
          });
          await tx.paymentReconciliationCase.upsert({
            where: { caseKey: `VNPAY-LATE-${payment.id}-${transactionNo}` },
            create: {
              paymentId: payment.id,
              caseKey: `VNPAY-LATE-${payment.id}-${transactionNo}`,
              reason: "VNPay xác nhận thu sau khi trạng thái đơn đã thay đổi.",
            },
            update: {},
          });
        }
        return this.successResponse(order.id, transactionNo);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private async claimAttempt(
    userId: number,
    orderId: number,
    txnRef: string,
  ): Promise<{ created: boolean; payment: Payment }> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`,
        );
        const order = await tx.order.findFirst({
          where: { id: orderId, userId },
        });
        if (!order) throw new NotFoundException("Không tìm thấy đơn hàng.");
        const existing = await tx.payment.findUnique({
          where: { vnpTxnRef: txnRef },
        });
        if (existing) {
          return { created: false, payment: existing };
        }
        if (
          order.paymentMethod !== PaymentMethod.VNPAY ||
          order.paymentStatus !== PaymentStatus.UNPAID ||
          order.status !== "AWAITING_PAYMENT" ||
          !order.paymentExpiresAt ||
          order.paymentExpiresAt.getTime() <= Date.now()
        ) {
          throw new ConflictException("Đơn hàng không thể thanh toán VNPay.");
        }
        const unresolved = await tx.payment.findFirst({
          where: {
            orderId,
            status: {
              in: [TransactionStatus.PENDING, TransactionStatus.UNKNOWN],
            },
          },
          select: { id: true },
        });
        if (unresolved) throw new ConflictException("PAYMENT_UNRESOLVED");
        const payment = await tx.payment.create({
          data: {
            orderId,
            method: PaymentMethod.VNPAY,
            provider: "VNPAY",
            status: TransactionStatus.PENDING,
            amount: this.money(order.total),
            vnpTxnRef: txnRef,
            expiresAt: order.paymentExpiresAt,
          },
        });
        return { created: true, payment };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private mapAttempt(payment: Payment) {
    if (!payment.vnpTxnRef || !payment.expiresAt) {
      throw new ConflictException("Dữ liệu lần thanh toán không hợp lệ.");
    }
    const statuses: Record<TransactionStatus, string> = {
      PENDING: payment.payUrl ? "PROCESSING" : "CREATED",
      SUCCEEDED: "SUCCEEDED",
      FAILED: "FAILED",
      EXPIRED: "CANCELLED",
      UNKNOWN: "UNKNOWN",
    };
    return {
      id: String(payment.id),
      orderId: String(payment.orderId),
      requestId: payment.vnpTxnRef,
      status: statuses[payment.status],
      amount: this.money(payment.amount),
      paymentUrl: payment.payUrl,
      expiresAt: payment.expiresAt.toISOString(),
    };
  }

  private attemptIdentity(orderId: number, key: string): string {
    this.validateIdempotencyKey(key);
    const digest = createHash("sha256")
      .update(`M07:VNPAY:${orderId}:${key}`, "utf8")
      .digest("hex");
    return `FH${orderId}-${digest.slice(0, 24)}`;
  }

  private stringQuery(query: Readonly<Record<string, unknown>>) {
    return Object.fromEntries(
      Object.entries(query).flatMap(([key, value]) =>
        typeof value === "string" ? [[key, value]] : [],
      ),
    );
  }

  private callbackAmount(value: string | undefined): number | null {
    if (!value || !/^[0-9]+$/.test(value)) return null;
    const amount = Number(value);
    if (!Number.isSafeInteger(amount) || amount < 0 || amount % 100 !== 0) {
      return null;
    }
    return amount / 100;
  }

  private callbackJson(
    query: Readonly<Record<string, string>>,
  ): Prisma.InputJsonObject {
    return { ...query };
  }

  private successResponse(
    orderId: number,
    transactionNo: string,
  ): VnpayCallbackResult {
    return {
      RspCode: "00",
      Message: "Confirm success",
      orderId: String(orderId),
      success: true,
      transactionNo,
    };
  }

  private async queueOrder(tx: Prisma.TransactionClient, orderId: number) {
    await tx.syncOutbox.upsert({
      where: { idempotencyKey: orderPushKey(orderId) },
      create: {
        orderId,
        type: SyncType.PUSH_ORDER,
        payload: { orderId: String(orderId) },
        idempotencyKey: orderPushKey(orderId),
        status: OutboxStatus.PENDING,
      },
      update: {},
    });
  }

  private orderId(value: string): number {
    if (!POSITIVE_INT32_ID_PATTERN.test(value)) {
      throw new BadRequestException("Mã đơn hàng không hợp lệ.");
    }
    return Number(value);
  }

  private validateIdempotencyKey(key: string): void {
    if (
      typeof key !== "string" ||
      key.length < 16 ||
      key.length > 128 ||
      !/^[\x21-\x7E]+$/.test(key)
    ) {
      throw new BadRequestException("Idempotency-Key không hợp lệ.");
    }
  }

  private money(value: Prisma.Decimal): number {
    const amount = value.toNumber();
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new ConflictException("Số tiền thanh toán không hợp lệ.");
    }
    return amount;
  }
}
