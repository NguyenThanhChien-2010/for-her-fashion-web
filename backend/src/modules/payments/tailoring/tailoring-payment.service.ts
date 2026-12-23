import { createHash } from "node:crypto";
import { BadGatewayException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Prisma } from "@prisma/client";
import { IsIn, IsInt, Min } from "class-validator";
import { PrismaService } from "../../prisma/prisma.service";
import { parseConsultation, serializeHistorySnapshot } from "../../tailoring/shared/mappers/tailoring.mapper";
import { MomoIpnDto, MomoPaymentChannel } from "../momo/dto/momo-payment.dto";
import { MomoGatewayClient } from "../momo/momo-gateway.client";
import { VnpayGatewayClient } from "../vnpay/vnpay-gateway.client";

type Provider = "MOMO" | "VNPAY";

export class TailoringPlanDto {
  @IsIn(["DEPOSIT", "FULL"])
  plan!: "DEPOSIT" | "FULL";

  @IsInt()
  @Min(1)
  version!: number;
}

export class TailoringPaymentDto extends TailoringPlanDto {
  @IsIn(["MOMO", "VNPAY"])
  provider!: Provider;
}

@Injectable()
export class TailoringPaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly momo: MomoGatewayClient,
    private readonly vnpay: VnpayGatewayClient,
    private readonly config: ConfigService,
  ) {}

  methods() {
    const demo = this.vnpay.isMockEnabled();
    return {
      MOMO: this.config.get<boolean>("MOMO_ENABLED", false),
      VNPAY: this.config.get<boolean>("VNPAY_ENABLED", false) && !demo,
      vnpayDemoUrl: demo ? this.config.getOrThrow<string>("VNPAY_MOCK_DEMO_URL") : null,
    };
  }

  private async payable(tx: Prisma.TransactionClient, userId: number, requestId: number, input: TailoringPlanDto, demo: boolean) {
    await tx.$queryRaw`SELECT id FROM tailoring_requests WHERE id = ${requestId} AND userId = ${userId} FOR UPDATE`;
    const ticket = await tx.tailoringRequest.findFirst({ where: { id: requestId, userId } });
    if (!ticket) throw new NotFoundException("Không tìm thấy yêu cầu đặt may.");
    const total = Number(ticket.quoteAmount);
    const paid = Number(ticket.paidAmount);
    const eligible = paid === 0 ? ticket.status === "QUOTED" : ticket.status === "DEPOSITED" && input.plan === "FULL";
    if (!eligible || ticket.version !== input.version || total <= paid) {
      throw new ConflictException("Báo giá chưa sẵn sàng hoặc đã thay đổi. Vui lòng tải lại yêu cầu.");
    }
    if (paid) {
      const mock = await tx.tailoringPayment.findFirst({ where: { requestId, provider: "VNPAY_MOCK", status: "SUCCEEDED" } });
      if (!!mock !== demo) throw new ConflictException("Không thể kết hợp thanh toán thật và giả lập.");
    }
    const amount = input.plan === "DEPOSIT" ? Math.ceil(total / 2) : total - paid;
    const now = new Date();
    const active = await tx.tailoringPayment.findFirst({
      where: { requestId, OR: [{ status: "UNKNOWN" }, { status: "PENDING", expiresAt: { gt: now } }] },
      orderBy: { status: "desc" },
    });
    return { ticket, total, paid, amount, active, now };
  }

  async confirmDemo(userId: number, requestId: number, key: string, input: TailoringPlanDto) {
    this.vnpay.ensureMockEnabled();
    const reference = "DEMO" + createHash("sha256").update(JSON.stringify([userId, requestId, key])).digest("hex").slice(0, 32);
    return this.prisma.$transaction(async tx => {
      const { ticket, total, paid, amount, active, now } = await this.payable(tx, userId, requestId, input, true);
      if (active || await tx.tailoringPayment.findUnique({ where: { reference } })) {
        throw new ConflictException("Đã có giao dịch. Vui lòng tải lại yêu cầu.");
      }
      const paidAmount = paid + amount;
      const status = paidAmount === total ? "PAID" : "DEPOSITED";
      const title = status === "PAID" ? "Đã thanh toán" : "Đã cọc";
      const description = `VNPay giả lập · ${title} ${amount.toLocaleString("vi-VN")} đ`;
      await tx.tailoringPayment.create({ data: {
        requestId, reference, provider: "VNPAY_MOCK", amount, quoteAmount: total, paidBefore: paid,
        status: "SUCCEEDED", expiresAt: now, gatewayKey: reference,
      } });
      await tx.tailoringRequest.update({ where: { id: requestId }, data: {
        status, paidAmount, version: { increment: 1 },
      } });
      await tx.tailoringHistory.create({ data: {
        requestId, fromStatus: ticket.status, toStatus: status, actorId: userId,
        note: serializeHistorySnapshot({
          action: "PAYMENT_RECEIVED", actorName: "VNPay giả lập", description,
          consultationContent: parseConsultation(ticket.details).consultationContent,
          quoteResult: total.toLocaleString("vi-VN") + " đ",
        }),
      } });
      await tx.adminNotification.create({ data: {
        type: "TAILORING_REQUESTED", title: "Đặt may · " + title + " (giả lập)",
        message: ticket.code + " · " + description, refType: "TAILORING_REQUEST",
        refId: String(requestId), actionUrl: "/admin/tailoring-requests/" + requestId,
        dedupeKey: "tailoring-demo:" + reference,
      } });
      return { status, paidAmount, simulated: true };
    });
  }

  async create(userId: number, requestId: number, key: string, input: TailoringPaymentDto, ipAddress: string) {
    const { provider } = input;
    if (!this.methods()[provider]) throw new ServiceUnavailableException("Phương thức thanh toán chưa được bật.");
    (provider === "MOMO" ? this.momo : this.vnpay).ensureConfigured();
    const redirectUrl = new URL("/tailoring?view=history", this.config.getOrThrow<string>("FRONTEND_URL")).href;
    const reference = "TM" + createHash("sha256").update(JSON.stringify([userId, requestId, key])).digest("hex").slice(0, 30);
    const attempt = await this.prisma.$transaction(async tx => {
      const { total, paid, amount, active, now } = await this.payable(tx, userId, requestId, input, false);
      if (active) {
        if (active.status === "UNKNOWN") throw new ConflictException("Giao dịch cần For Her đối soát.");
        if (active.provider === provider && Number(active.amount) === amount && active.paymentUrl &&
            Number(active.paidBefore) === paid && Number(active.quoteAmount) === total) return active;
        throw new ConflictException("Đã có phiên thanh toán. Vui lòng thử lại sau khi phiên kết thúc.");
      }
      if (await tx.tailoringPayment.findUnique({ where: { reference } })) {
        throw new ConflictException("Phiên thanh toán đã kết thúc.");
      }
      return tx.tailoringPayment.create({ data: {
        requestId, provider, reference, amount, paidBefore: paid, quoteAmount: total,
        expiresAt: new Date(now.getTime() + 15 * 60_000),
      } });
    });
    const amount = Number(attempt.amount);
    const { expiresAt } = attempt;
    if (attempt.paymentUrl) return { amount, expiresAt, paymentUrl: attempt.paymentUrl };
    let paymentUrl: string | null = null;
    try {
      if (provider === "MOMO") {
        const result = await this.momo.createPayment({
          amount, channel: MomoPaymentChannel.QR, orderId: reference, requestId: reference, redirectUrl, expiryMinutes: 15,
        });
        if (result.resultCode === 0 && result.orderId === reference && result.requestId === reference && result.amount === amount) {
          paymentUrl = result.payUrl;
        }
      } else {
        paymentUrl = this.vnpay.createPaymentUrl({ amount, expiresAt, txnRef: reference, locale: "vn", ipAddress, redirectUrl });
      }
      if (!paymentUrl || new URL(paymentUrl).protocol !== "https:") throw new BadGatewayException("Không tạo được liên kết thanh toán.");
    } catch (error) {
      // No link has been exposed to the customer.
      await this.prisma.tailoringPayment.updateMany({ where: { reference, status: "PENDING" }, data: { status: "FAILED" } });
      throw error;
    }
    const saved = await this.prisma.tailoringPayment.updateMany({
      where: { reference, status: "PENDING", expiresAt: { gt: new Date() } }, data: { paymentUrl },
    });
    if (!saved.count) throw new ConflictException("Phiên thanh toán đã kết thúc.");
    return { amount, expiresAt, paymentUrl };
  }

  async momoIpn(input: MomoIpnDto) {
    if (!this.momo.verifyIpn(input) || input.requestId !== input.orderId || input.orderInfo !== this.momo.orderInfo() ||
        (input.resultCode === 0 && !input.transId)) throw new ForbiddenException();
    if (input.resultCode === 1000 || input.resultCode === 7000 || input.resultCode === 7002) return;
    const result = await this.settle("MOMO", input.orderId, input.amount, String(input.transId), input.resultCode === 0);
    if (result === "01" || result === "04") throw new ForbiddenException();
  }

  async vnpayIpn(query: Record<string, unknown>) {
    const params = query as Record<string, string>;
    if (Object.values(query).some(v => typeof v !== "string") || !this.vnpay.verifyCallback(params)) {
      return { RspCode: "97", Message: "Invalid signature" };
    }
    const success = params.vnp_ResponseCode === "00" && params.vnp_TransactionStatus === "00";
    if (!/^\d{1,14}$/.test(params.vnp_Amount) || (success && !/^[1-9]\d{0,49}$/.test(params.vnp_TransactionNo))) {
      return { RspCode: "04", Message: "Invalid transaction" };
    }
    const code = await this.settle("VNPAY", params.vnp_TxnRef, Number(params.vnp_Amount) / 100, params.vnp_TransactionNo, success);
    return { RspCode: code, Message: { "00": "Confirm Success", "01": "Order not found", "02": "Already confirmed", "04": "Invalid amount" }[code] };
  }

  private async settle(provider: Provider, reference: string, amount: number, transaction: string, success: boolean) {
    const entry = await this.prisma.tailoringPayment.findUnique({ where: { reference }, select: { requestId: true } });
    if (!entry) return "01" as const;
    const { requestId } = entry;
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM tailoring_requests WHERE id = ${requestId} FOR UPDATE`;
      const payment = await tx.tailoringPayment.findUniqueOrThrow({ where: { reference }, include: { request: true } });
      if (payment.provider !== provider || payment.reference !== reference) return "01" as const;
      if (Number(payment.amount) !== amount) return "04" as const;
      if (payment.status === "SUCCEEDED" || payment.status === "UNKNOWN") return "02" as const;
      const where = { reference };
      if (!success) {
        await tx.tailoringPayment.update({ where, data: { status: "FAILED" } });
        return "00" as const;
      }
      const ticket = payment.request;
      const paid = Number(ticket.paidAmount);
      const total = Number(ticket.quoteAmount);
      const gatewayKey = provider + ":" + transaction;
      if (await tx.tailoringPayment.findUnique({ where: { gatewayKey } })) return "02" as const;
      const matches = ticket.status === (paid ? "DEPOSITED" : "QUOTED") &&
        total === Number(payment.quoteAmount) && paid === Number(payment.paidBefore) && paid + amount <= total;
      await tx.tailoringPayment.update({ where, data: {
        status: matches ? "SUCCEEDED" : "UNKNOWN", verifiedAt: new Date(), gatewayKey,
      } });
      const status = !matches ? ticket.status : paid + amount === total ? "PAID" : "DEPOSITED";
      await tx.tailoringRequest.update({ where: { id: requestId }, data: {
        status, paidAmount: matches ? paid + amount : paid, version: { increment: 1 },
      } });
      const { consultationContent } = parseConsultation(ticket.details);
      await tx.tailoringHistory.create({ data: {
        requestId, fromStatus: ticket.status, toStatus: status,
        note: serializeHistorySnapshot({
          action: "PAYMENT_RECEIVED", actorName: provider, consultationContent,
          quoteResult: Number(payment.quoteAmount).toLocaleString("vi-VN") + " đ",
          description: (matches ? "Đã nhận " : "Cần đối soát ") + amount.toLocaleString("vi-VN") + " đ qua " + provider,
        }),
      } });
      return "00" as const;
    });
  }
}
