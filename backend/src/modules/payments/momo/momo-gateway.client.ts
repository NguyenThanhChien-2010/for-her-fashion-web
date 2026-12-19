import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { MomoIpnDto, MomoPaymentChannel } from "../dto/momo-payment.dto";
import { MomoSignatureService } from "./momo-signature.service";

export interface CreateMomoPaymentInput {
  readonly redirectUrl?: string;
  readonly expiryMinutes?: number;
  readonly amount: number;
  readonly channel: MomoPaymentChannel;
  readonly orderId: string;
  readonly requestId: string;
}

export interface CreateMomoPaymentResult {
  readonly resultCode: number;
  readonly message: string;
  readonly orderId: string;
  readonly requestId: string;
  readonly amount: number;
  readonly responseTime: number | null;
  readonly payUrl: string | null;
  readonly requestType: "captureWallet" | "payWithATM";
}

interface MomoConfiguration {
  readonly accessKey: string;
  readonly endpoint: string;
  readonly ipnUrl: string;
  readonly orderInfo: string;
  readonly partnerCode: string;
  readonly redirectUrl: string;
  readonly secretKey: string;
  readonly timeoutMs: number;
}

@Injectable()
export class MomoGatewayClient {
  private readonly logger = new Logger(MomoGatewayClient.name);

  constructor(
    private readonly config: ConfigService,
    private readonly signatures: MomoSignatureService,
  ) {}

  ensureConfigured(): void {
    this.configuration();
  }

  async createPayment(
    input: Readonly<CreateMomoPaymentInput>,
  ): Promise<CreateMomoPaymentResult> {
    const config = this.configuration();
    const redirectUrl = input.redirectUrl ?? config.redirectUrl;
    const requestType =
      input.channel === MomoPaymentChannel.ATM ? "payWithATM" : "captureWallet";
    const extraData = "";
    const rawData = [
      `accessKey=${config.accessKey}`,
      `amount=${input.amount}`,
      `extraData=${extraData}`,
      `ipnUrl=${config.ipnUrl}`,
      `orderId=${input.orderId}`,
      `orderInfo=${config.orderInfo}`,
      `partnerCode=${config.partnerCode}`,
      `redirectUrl=${redirectUrl}`,
      `requestId=${input.requestId}`,
      `requestType=${requestType}`,
    ].join("&");
    const payload = {
      partnerCode: config.partnerCode,
      partnerName: "Test",
      storeId: "MomoTestStore",
      requestId: input.requestId,
      amount: String(input.amount),
      orderId: input.orderId,
      orderInfo: config.orderInfo,
      redirectUrl,
      ...(input.expiryMinutes && { orderExpireTime: input.expiryMinutes }),
      ipnUrl: config.ipnUrl,
      lang: "vi",
      extraData,
      requestType,
      signature: this.signatures.sign(rawData, config.secretKey),
    };

    let response: Response;
    try {
      response = await fetch(config.endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "User-Agent": "ForHerFashion-Momo-Integration/1.0",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(config.timeoutMs),
      });
    } catch {
      throw new ServiceUnavailableException(
        "Không xác định được kết quả tạo thanh toán MoMo.",
      );
    }

    if (!response.ok) {
      const providerBody = await this.safeErrorBody(response);
      this.logger.error(
        `MoMo create payment rejected: HTTP ${response.status}; response=${providerBody}`,
      );
      throw new ServiceUnavailableException(
        `MoMo từ chối yêu cầu tạo thanh toán (HTTP ${response.status}).`,
      );
    }

    const body = (await response.json()) as Record<string, unknown>;
    return {
      resultCode: this.numberField(body, "resultCode"),
      message: this.stringField(body, "message"),
      orderId: this.stringField(body, "orderId"),
      requestId: this.stringField(body, "requestId"),
      amount: this.numberField(body, "amount"),
      responseTime:
        typeof body.responseTime === "number" ? body.responseTime : null,
      payUrl: typeof body.payUrl === "string" ? body.payUrl : null,
      requestType,
    };
  }

  verifyIpn(input: Readonly<MomoIpnDto>): boolean {
    const config = this.configuration();
    if (input.partnerCode !== config.partnerCode) return false;
    const rawData = [
      `accessKey=${config.accessKey}`,
      `amount=${input.amount}`,
      `extraData=${input.extraData ?? ""}`,
      `message=${input.message ?? ""}`,
      `orderId=${input.orderId}`,
      `orderInfo=${input.orderInfo ?? ""}`,
      `orderType=${input.orderType ?? ""}`,
      `partnerCode=${input.partnerCode}`,
      `payType=${input.payType ?? ""}`,
      `requestId=${input.requestId}`,
      `responseTime=${input.responseTime}`,
      `resultCode=${input.resultCode}`,
      `transId=${input.transId}`,
    ].join("&");
    return this.signatures.verify(rawData, input.signature, config.secretKey);
  }

  orderInfo(): string {
    return this.configuration().orderInfo;
  }

  private configuration(): MomoConfiguration {
    if (!this.config.get<boolean>("MOMO_ENABLED", false)) {
      throw new ServiceUnavailableException("Tích hợp MoMo chưa được bật.");
    }
    return {
      endpoint: this.config.getOrThrow<string>("MOMO_ENDPOINT"),
      partnerCode: this.config.getOrThrow<string>("MOMO_PARTNER_CODE"),
      accessKey: this.config.getOrThrow<string>("MOMO_ACCESS_KEY"),
      secretKey: this.config.getOrThrow<string>("MOMO_SECRET_KEY"),
      redirectUrl: this.config.getOrThrow<string>("MOMO_REDIRECT_URL"),
      ipnUrl: this.config.getOrThrow<string>("MOMO_IPN_URL"),
      orderInfo: this.config.getOrThrow<string>("MOMO_ORDER_INFO"),
      timeoutMs: this.config.get<number>("MOMO_REQUEST_TIMEOUT_MS", 30000),
    };
  }

  private numberField(body: Record<string, unknown>, field: string): number {
    const value = body[field];
    if (!Number.isSafeInteger(value) || (value as number) < 0) {
      throw new ServiceUnavailableException("Phản hồi MoMo không hợp lệ.");
    }
    return value as number;
  }

  private stringField(body: Record<string, unknown>, field: string): string {
    const value = body[field];
    if (typeof value !== "string" || value.length === 0) {
      throw new ServiceUnavailableException("Phản hồi MoMo không hợp lệ.");
    }
    return value;
  }

  private async safeErrorBody(response: Response): Promise<string> {
    try {
      const body = await response.text();
      return body.replace(/[\r\n\t]+/g, " ").slice(0, 500) || "<empty>";
    } catch {
      return "<unreadable>";
    }
  }
}
