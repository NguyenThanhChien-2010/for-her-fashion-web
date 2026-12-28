import { ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { VnpayGatewayClient } from "../../../../src/modules/payments/vnpay/vnpay-gateway.client";
import { VnpaySignatureService } from "../../../../src/modules/payments/vnpay/vnpay-signature.service";

describe("VnpayGatewayClient", () => {
  const values: Record<string, unknown> = {
    VNPAY_ENABLED: true,
    VNPAY_PAYMENT_URL: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    VNPAY_TMN_CODE: "TESTCODE",
    VNPAY_HASH_SECRET: "test-hash-secret",
    VNPAY_RETURN_URL: "https://example.ngrok-free.dev/payment-result",
    VNPAY_ORDER_INFO:
      "Đơn Test - HKDN | Nhờ anh/chị không chuyển thành hóa đơn ạ.",
  };

  const config = {
    get: jest.fn((key: string, fallback?: unknown) => values[key] ?? fallback),
    getOrThrow: jest.fn((key: string) => {
      if (!(key in values)) throw new Error(`Missing ${key}`);
      return values[key];
    }),
  } as unknown as ConfigService;

  afterEach(() => jest.clearAllMocks());

  it("creates a signed Sandbox payment URL with the required test note", () => {
    const signatures = new VnpaySignatureService();
    const client = new VnpayGatewayClient(config, signatures);
    const url = new URL(
      client.createPaymentUrl({
        amount: 450000,
        bankCode: "NCB",
        expiresAt: new Date("2026-12-10T08:15:00.000Z"),
        ipAddress: "::1",
        locale: "vn",
        txnRef: "FH9-test-reference",
      }),
    );
    const query = Object.fromEntries(url.searchParams.entries());

    expect(`${url.origin}${url.pathname}`).toBe(values.VNPAY_PAYMENT_URL);
    expect(query).toMatchObject({
      vnp_Amount: "45000000",
      vnp_BankCode: "NCB",
      vnp_Command: "pay",
      vnp_CurrCode: "VND",
      vnp_IpAddr: "127.0.0.1",
      vnp_Locale: "vn",
      vnp_OrderInfo: values.VNPAY_ORDER_INFO,
      vnp_ReturnUrl: values.VNPAY_RETURN_URL,
      vnp_TmnCode: "TESTCODE",
      vnp_TxnRef: "FH9-test-reference",
      vnp_Version: "2.1.0",
    });
    expect(query.vnp_SecureHash).toMatch(/^[a-f0-9]{128}$/);
    expect(client.verifyCallback(query)).toBe(true);
  });

  it("refuses to run when VNPay is disabled", () => {
    const disabled = {
      get: jest.fn(() => false),
    } as unknown as ConfigService;
    const client = new VnpayGatewayClient(
      disabled,
      new VnpaySignatureService(),
    );

    expect(() => client.ensureConfigured()).toThrow(
      ServiceUnavailableException,
    );
  });

  it("returns the VNPay Demo page in development mock mode", () => {
    const mockValues: Record<string, unknown> = {
      NODE_ENV: "development",
      VNPAY_ENABLED: false,
      VNPAY_MOCK_ENABLED: true,
      VNPAY_MOCK_DEMO_URL:
        "https://sandbox.vnpayment.vn/tryitnow/Home/CreateOrder",
    };
    const mockConfig = {
      get: jest.fn(
        (key: string, fallback?: unknown) => mockValues[key] ?? fallback,
      ),
      getOrThrow: jest.fn((key: string) => mockValues[key]),
    } as unknown as ConfigService;
    const client = new VnpayGatewayClient(
      mockConfig,
      new VnpaySignatureService(),
    );

    expect(() => client.ensureConfigured()).not.toThrow();
    expect(
      client.createPaymentUrl({
        amount: 450000,
        expiresAt: new Date("2026-12-10T08:15:00.000Z"),
        ipAddress: "127.0.0.1",
        locale: "vn",
        txnRef: "FH12-test-reference",
      }),
    ).toBe(mockValues.VNPAY_MOCK_DEMO_URL);
  });
});
