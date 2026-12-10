import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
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
import { PrismaService } from "../../prisma/prisma.service";
import { orderPushKey } from "../../orders/outbox/order-outbox-integration.service";
import { CustomerOrderDetailService } from "../../orders/tracking/customer-order-detail.service";
import {
  MomoAttemptRequestDto,
  MomoIpnDto,
  SwitchToCodDto,
} from "../dto/momo-payment.dto";
import {
  CreateMomoPaymentResult,
  MomoGatewayClient,
} from "./momo-gateway.client";

type PaymentRow = Payment;

interface ClaimedAttempt {
  readonly created: boolean;
  readonly payment: PaymentRow;
}

@Injectable()
export class MomoPaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: MomoGatewayClient,
    private readonly orderDetails: CustomerOrderDetailService,
  ) {}

  async createAttempt(
    userId: number,
    orderIdValue: string,
    idempotencyKey: string,
    input: Readonly<MomoAttemptRequestDto>,
  ) {
    this.gateway.ensureConfigured();
    const orderId = this.orderId(orderIdValue);
    const identity = this.attemptIdentity(orderId, idempotencyKey);
    const claimed = await this.claimAttempt(userId, orderId, identity);
    if (
      !claimed.created &&
      (claimed.payment.status !== TransactionStatus.PENDING ||
        claimed.payment.payUrl !== null)
    ) {
      return this.mapAttempt(claimed.payment);
    }

    const payment = claimed.payment;
    const amount = this.money(payment.amount);
    let result: CreateMomoPaymentResult;
    try {
      result = await this.gateway.createPayment({
        amount,
        channel: input.channel,
        orderId: payment.momoOrderId!,
        requestId: payment.momoRequestId!,
      });
    } catch (error) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: TransactionStatus.UNKNOWN },
      });
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException(
        "Không xác định được kết quả tạo thanh toán MoMo.",
      );
    }

    const responseMatches =
      result.orderId === payment.momoOrderId &&
      result.requestId === payment.momoRequestId &&
      result.amount === amount;
    const usablePayUrl =
      result.resultCode === 0 &&
      responseMatches &&
      result.payUrl !== null &&
      this.isHttpsUrl(result.payUrl);
    const status = this.resolveAttemptStatus(
      usablePayUrl,
      responseMatches,
      result.resultCode,
    );
    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status,
        payUrl: usablePayUrl ? result.payUrl : null,
        rawResponse: this.createResponseJson(result),
      },
    });
    return this.mapAttempt(updated);
  }

  async switchToCod(
    userId: number,
    orderIdValue: string,
    idempotencyKey: string,
    input: Readonly<SwitchToCodDto>,
  ) {
    const orderId = this.orderId(orderIdValue);
    this.validateIdempotencyKey(idempotencyKey);
    await this.prisma.$transaction(
      async (tx) => {
        await this.lockOrder(tx, orderId);
        const order = await tx.order.findFirst({
          where: { id: orderId, userId },
        });
        if (!order) throw new NotFoundException("Không tìm thấy đơn hàng.");
        if (
          order.paymentMethod === PaymentMethod.COD &&
          order.status === "AWAITING_CONFIRMATION" &&
          order.paymentStatus === PaymentStatus.UNPAID &&
          order.version === input.version + 1
        ) {
          return;
        }
        if (order.version !== input.version) {
          throw new ConflictException("Đơn hàng đã được cập nhật.");
        }
        if (
          (order.paymentMethod !== PaymentMethod.MOMO &&
            order.paymentMethod !== PaymentMethod.VNPAY) ||
          order.status !== "AWAITING_PAYMENT" ||
          order.paymentStatus !== PaymentStatus.UNPAID ||
          !order.paymentExpiresAt ||
          order.paymentExpiresAt.getTime() <= Date.now()
        ) {
          throw new ConflictException("Đơn hàng không thể chuyển sang COD.");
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
        if (unresolved) {
          throw new ConflictException("PAYMENT_UNRESOLVED");
        }
        const previousPaymentMethod = order.paymentMethod;
        const changed = await tx.order.updateMany({
          where: {
            id: orderId,
            userId,
            version: input.version,
            paymentMethod: previousPaymentMethod,
            paymentStatus: PaymentStatus.UNPAID,
            status: "AWAITING_PAYMENT",
          },
          data: {
            paymentMethod: PaymentMethod.COD,
            status: "AWAITING_CONFIRMATION",
            paymentExpiresAt: null,
            version: { increment: 1 },
          },
        });
        if (changed.count !== 1) {
          throw new ConflictException("Đơn hàng đã được cập nhật.");
        }
        await tx.orderStatusHistory.create({
          data: {
            orderId,
            fromStatus: "AWAITING_PAYMENT",
            toStatus: "AWAITING_CONFIRMATION",
            source: StatusSource.CUSTOMER,
            actorId: userId,
            note: `Chuyển sang COD: ${input.reason}`.slice(0, 255),
          },
        });
        await this.queueOrder(tx, orderId);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return this.orderDetails.detail(userId, orderIdValue);
  }

  async processIpn(input: Readonly<MomoIpnDto>): Promise<void> {
    if (!this.gateway.verifyIpn(input)) {
      throw new ForbiddenException("Chữ ký MoMo không hợp lệ.");
    }
    await this.prisma.$transaction(
      async (tx) => {
        await this.lockPayment(tx, input.orderId);
        const payment = await tx.payment.findUnique({
          where: { momoOrderId: input.orderId },
          include: { order: true },
        });
        if (!payment)
          throw new NotFoundException("Không tìm thấy lần thanh toán.");
        if (
          payment.momoRequestId !== input.requestId ||
          this.money(payment.amount) !== input.amount ||
          (input.orderInfo !== undefined &&
            input.orderInfo !== this.gateway.orderInfo())
        ) {
          throw new ConflictException(
            "Thông tin IPN không khớp lần thanh toán.",
          );
        }
        const transId = String(input.transId);
        if (
          payment.status === TransactionStatus.SUCCEEDED &&
          payment.momoTransId === transId
        ) {
          return;
        }
        if (payment.status === TransactionStatus.SUCCEEDED) {
          throw new ConflictException(
            "Giao dịch đã được xác nhận bằng mã khác.",
          );
        }
        const rawResponse = this.ipnJson(input);
        if (input.resultCode !== 0) {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: TransactionStatus.UNKNOWN,
              verifiedAt: new Date(),
              rawResponse,
            },
          });
          return;
        }
        const now = new Date();
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: TransactionStatus.SUCCEEDED,
            momoTransId: transId,
            providerTransactionKey: `MOMO:${transId}`,
            verifiedAt: now,
            paidAt: now,
            rawResponse,
          },
        });
        const order = payment.order;
        if (
          order.paymentMethod === PaymentMethod.MOMO &&
          order.paymentStatus === PaymentStatus.UNPAID &&
          order.status === "AWAITING_PAYMENT"
        ) {
          const changed = await tx.order.updateMany({
            where: {
              id: order.id,
              version: order.version,
              paymentMethod: PaymentMethod.MOMO,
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
              note: "MoMo đã xác nhận thanh toán.",
            },
          });
          await this.queueOrder(tx, order.id);
          return;
        }
        if (
          order.paymentMethod === PaymentMethod.MOMO &&
          order.paymentStatus === PaymentStatus.PAID
        ) {
          return;
        }
        await tx.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: PaymentStatus.NEEDS_RECONCILIATION,
            version: { increment: 1 },
          },
        });
        await tx.paymentReconciliationCase.upsert({
          where: { caseKey: `MOMO-LATE-${payment.id}-${transId}` },
          create: {
            paymentId: payment.id,
            caseKey: `MOMO-LATE-${payment.id}-${transId}`,
            reason: "MoMo xác nhận thu sau khi trạng thái đơn đã thay đổi.",
          },
          update: {},
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private async claimAttempt(
    userId: number,
    orderId: number,
    identity: Readonly<{ momoOrderId: string; requestId: string }>,
  ): Promise<ClaimedAttempt> {
    return this.prisma.$transaction(
      async (tx) => {
        await this.lockOrder(tx, orderId);
        const order = await tx.order.findFirst({
          where: { id: orderId, userId },
        });
        if (!order) throw new NotFoundException("Không tìm thấy đơn hàng.");
        const existing = await tx.payment.findUnique({
          where: { momoOrderId: identity.momoOrderId },
        });
        if (existing) return { created: false, payment: existing };
        if (
          order.paymentMethod !== PaymentMethod.MOMO ||
          order.paymentStatus !== PaymentStatus.UNPAID ||
          order.status !== "AWAITING_PAYMENT" ||
          !order.paymentExpiresAt ||
          order.paymentExpiresAt.getTime() <= Date.now()
        ) {
          throw new ConflictException("Đơn hàng không thể thanh toán MoMo.");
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
        const amount = this.money(order.total);
        const payment = await tx.payment.create({
          data: {
            orderId,
            method: PaymentMethod.MOMO,
            provider: "MOMO",
            status: TransactionStatus.PENDING,
            amount,
            momoOrderId: identity.momoOrderId,
            momoRequestId: identity.requestId,
            expiresAt: order.paymentExpiresAt,
          },
        });
        return { created: true, payment };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private async lockOrder(tx: Prisma.TransactionClient, orderId: number) {
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`,
    );
  }

  private async lockPayment(tx: Prisma.TransactionClient, momoOrderId: string) {
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM payments WHERE momoOrderId = ${momoOrderId} FOR UPDATE`,
    );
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

  private attemptIdentity(orderId: number, key: string) {
    this.validateIdempotencyKey(key);
    const digest = createHash("sha256")
      .update(`M07:${orderId}:${key}`, "utf8")
      .digest("hex");
    return {
      momoOrderId: `FH${orderId}-${digest.slice(0, 24)}`,
      requestId: digest.slice(0, 50),
    };
  }

  private mapAttempt(payment: PaymentRow) {
    if (!payment.momoRequestId || !payment.expiresAt) {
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
      requestId: payment.momoRequestId,
      status: statuses[payment.status],
      amount: this.money(payment.amount),
      paymentUrl: payment.payUrl,
      expiresAt: payment.expiresAt.toISOString(),
    };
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

  private resolveAttemptStatus(
    usablePayUrl: boolean,
    responseMatches: boolean,
    resultCode: number,
  ): TransactionStatus {
    if (usablePayUrl) return TransactionStatus.PENDING;
    if (responseMatches && resultCode !== 0) return TransactionStatus.FAILED;
    return TransactionStatus.UNKNOWN;
  }

  private money(value: Prisma.Decimal): number {
    const amount = value.toNumber();
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new ConflictException("Số tiền thanh toán không hợp lệ.");
    }
    return amount;
  }

  private isHttpsUrl(value: string): boolean {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }

  private createResponseJson(
    result: CreateMomoPaymentResult,
  ): Prisma.InputJsonObject {
    return {
      resultCode: result.resultCode,
      message: result.message,
      orderId: result.orderId,
      requestId: result.requestId,
      amount: result.amount,
      responseTime: result.responseTime,
      payUrl: result.payUrl,
      requestType: result.requestType,
    };
  }

  private ipnJson(input: Readonly<MomoIpnDto>): Prisma.InputJsonObject {
    return {
      partnerCode: input.partnerCode,
      orderId: input.orderId,
      requestId: input.requestId,
      amount: input.amount,
      orderInfo: input.orderInfo ?? null,
      orderType: input.orderType ?? null,
      transId: input.transId,
      resultCode: input.resultCode,
      message: input.message ?? null,
      payType: input.payType ?? null,
      responseTime: input.responseTime,
      extraData: input.extraData ?? "",
    };
  }
}
