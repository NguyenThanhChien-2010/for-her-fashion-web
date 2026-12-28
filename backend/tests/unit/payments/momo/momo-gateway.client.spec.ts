import "reflect-metadata";

import { ConfigService } from "@nestjs/config";

import { MomoPaymentChannel } from "../../../../src/modules/payments/momo/dto/momo-payment.dto";
import { MomoGatewayClient } from "../../../../src/modules/payments/momo/momo-gateway.client";
import { MomoSignatureService } from "../../../../src/modules/payments/momo/momo-signature.service";

describe("MomoGatewayClient", () => {
  const values: Record<string, unknown> = {
    MOMO_ENABLED: true,
    MOMO_ENDPOINT: "https://test-payment.momo.vn/v2/gateway/api/create",
    MOMO_PARTNER_CODE: "PARTNER_TEST",
    MOMO_ACCESS_KEY: "ACCESS_TEST",
    MOMO_SECRET_KEY: "secret-for-unit-test",
    MOMO_REDIRECT_URL: "http://localhost:3001/payment-result",
    MOMO_IPN_URL: "http://localhost:3000/api/v1/integrations/momo/ipn",
    MOMO_ORDER_INFO:
      "Đơn Test - HKDN | Nhờ anh/chị không chuyển thành hóa đơn ạ.",
    MOMO_REQUEST_TIMEOUT_MS: 30000,
  };
  const config = {
    get: jest.fn((key: string, fallback?: unknown) => values[key] ?? fallback),
    getOrThrow: jest.fn((key: string) => {
      if (!(key in values)) throw new Error(`Missing ${key}`);
      return values[key];
    }),
  } as unknown as ConfigService;
  const client = new MomoGatewayClient(config, new MomoSignatureService());
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  it.each([
    [MomoPaymentChannel.QR, "captureWallet"],
    [MomoPaymentChannel.ATM, "payWithATM"],
  ] as const)("creates %s payments using %s", async (channel, requestType) => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        resultCode: 0,
        message: "Successful.",
        orderId: "FH123-attempt",
        requestId: "request-123",
        amount: 350000,
        responseTime: 1794898800000,
        payUrl: "https://test-payment.momo.vn/pay/123",
      }),
    });

    const result = await client.createPayment({
      amount: 350000,
      channel,
      orderId: "FH123-attempt",
      requestId: "request-123",
    });

    expect(result.requestType).toBe(requestType);
    const request = (global.fetch as jest.Mock).mock.calls[0][1];
    const body = JSON.parse(request.body as string) as Record<string, unknown>;
    expect(body).toMatchObject({
      requestType,
      orderInfo: values.MOMO_ORDER_INFO,
      partnerName: "Test",
      storeId: "MomoTestStore",
      amount: "350000",
    });
    expect(request.headers).toMatchObject({
      Accept: "application/json",
      "Content-Type": "application/json",
    });
    expect(body.signature).toMatch(/^[a-f0-9]{64}$/);
  });

  it("reports the upstream HTTP status when MoMo rejects the request", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => "Forbidden by gateway",
    });

    await expect(
      client.createPayment({
        amount: 350000,
        channel: MomoPaymentChannel.QR,
        orderId: "FH123-attempt",
        requestId: "request-123",
      }),
    ).rejects.toThrow("HTTP 403");
  });

  it("verifies the canonical MoMo IPN signature", () => {
    const input = {
      partnerCode: "PARTNER_TEST",
      orderId: "FH123-attempt",
      requestId: "request-123",
      amount: 350000,
      orderInfo: values.MOMO_ORDER_INFO as string,
      orderType: "momo_wallet",
      transId: 123456789,
      resultCode: 0,
      message: "Successful.",
      payType: "qr",
      responseTime: 1794898800000,
      extraData: "",
      signature: "",
    };
    const rawData = [
      "accessKey=ACCESS_TEST",
      "amount=350000",
      "extraData=",
      "message=Successful.",
      "orderId=FH123-attempt",
      `orderInfo=${values.MOMO_ORDER_INFO as string}`,
      "orderType=momo_wallet",
      "partnerCode=PARTNER_TEST",
      "payType=qr",
      "requestId=request-123",
      "responseTime=1794898800000",
      "resultCode=0",
      "transId=123456789",
    ].join("&");
    input.signature = new MomoSignatureService().sign(
      rawData,
      "secret-for-unit-test",
    );

    expect(client.verifyIpn(input)).toBe(true);
    expect(client.verifyIpn({ ...input, amount: 350001 })).toBe(false);
  });
});
