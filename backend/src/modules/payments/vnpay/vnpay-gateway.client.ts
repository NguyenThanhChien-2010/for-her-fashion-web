import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { VnpaySignatureService } from "./vnpay-signature.service";

export interface CreateVnpayPaymentInput {
  readonly redirectUrl?: string;
  readonly amount: number;
  readonly bankCode?: string;
  readonly expiresAt: Date;
  readonly ipAddress: string;
  readonly locale: "vn" | "en";
  readonly txnRef: string;
}

interface VnpayConfiguration {
  readonly hashSecret: string;
  readonly orderInfo: string;
  readonly paymentUrl: string;
  readonly returnUrl: string;
  readonly tmnCode: string;
}

@Injectable()
export class VnpayGatewayClient {
  constructor(
    private readonly config: ConfigService,
    private readonly signatures: VnpaySignatureService,
  ) {}

  ensureConfigured(): void {
    if (this.isMockEnabled()) return;
    this.configuration();
  }

  ensureMockEnabled(): void {
    if (!this.isMockEnabled()) {
      throw new ServiceUnavailableException(
        "Chế độ VNPay mock chưa được bật hoặc không được phép.",
      );
    }
  }

  createPaymentUrl(input: Readonly<CreateVnpayPaymentInput>): string {
    if (this.isMockEnabled()) {
      return this.config.getOrThrow<string>("VNPAY_MOCK_DEMO_URL");
    }
    const config = this.configuration();
    const params: Record<string, string> = {
      vnp_Amount: String(input.amount * 100),
      vnp_Command: "pay",
      vnp_CreateDate: this.vnpDate(new Date()),
      vnp_CurrCode: "VND",
      vnp_ExpireDate: this.vnpDate(input.expiresAt),
      vnp_IpAddr: this.normalizeIp(input.ipAddress),
      vnp_Locale: input.locale,
      vnp_OrderInfo: config.orderInfo,
      vnp_OrderType: "other",
      vnp_ReturnUrl: input.redirectUrl ?? config.returnUrl,
      vnp_TmnCode: config.tmnCode,
      vnp_TxnRef: input.txnRef,
      vnp_Version: "2.1.0",
    };
    if (input.bankCode) params.vnp_BankCode = input.bankCode;
    const signature = this.signatures.sign(params, config.hashSecret);
    return `${config.paymentUrl}?${this.signatures.canonicalize(params)}&vnp_SecureHash=${signature}`;
  }

  verifyCallback(params: Readonly<Record<string, string>>): boolean {
    const config = this.configuration();
    return (
      params.vnp_TmnCode === config.tmnCode &&
      typeof params.vnp_SecureHash === "string" &&
      this.signatures.verify(params, params.vnp_SecureHash, config.hashSecret)
    );
  }

  private configuration(): VnpayConfiguration {
    if (!this.config.get<boolean>("VNPAY_ENABLED", false)) {
      throw new ServiceUnavailableException("Tích hợp VNPay chưa được bật.");
    }
    return {
      paymentUrl: this.config.getOrThrow<string>("VNPAY_PAYMENT_URL"),
      tmnCode: this.config.getOrThrow<string>("VNPAY_TMN_CODE"),
      hashSecret: this.config.getOrThrow<string>("VNPAY_HASH_SECRET"),
      returnUrl: this.config.getOrThrow<string>("VNPAY_RETURN_URL"),
      orderInfo: this.config.getOrThrow<string>("VNPAY_ORDER_INFO"),
    };
  }

  isMockEnabled(): boolean {
    return (
      this.config.get<string>("NODE_ENV", "development") !== "production" &&
      this.config.get<boolean>("VNPAY_MOCK_ENABLED", false)
    );
  }

  private normalizeIp(value: string): string {
    if (!value || value === "::1") return "127.0.0.1";
    return value.startsWith("::ffff:") ? value.slice(7) : value;
  }

  private vnpDate(value: Date): string {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(value);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? "";
    return `${part("year")}${part("month")}${part("day")}${part("hour")}${part("minute")}${part("second")}`;
  }
}
