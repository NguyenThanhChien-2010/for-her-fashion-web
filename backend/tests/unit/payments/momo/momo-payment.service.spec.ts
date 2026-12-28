import "reflect-metadata";

import { Prisma, TransactionStatus } from "@prisma/client";

import { MomoPaymentChannel } from "../../../../src/modules/payments/momo/dto/momo-payment.dto";
import { MomoPaymentService } from "../../../../src/modules/payments/momo/momo-payment.service";

describe("MomoPaymentService", () => {
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  function setup() {
    const payment = {
      id: 30,
      orderId: 12,
      method: "MOMO",
      provider: "MOMO",
      status: TransactionStatus.PENDING,
      amount: new Prisma.Decimal(350000),
      refundedAmount: new Prisma.Decimal(0),
      reservedRefundAmount: new Prisma.Decimal(0),
      providerTransactionKey: null,
      verifiedAt: null,
      version: 1,
      momoOrderId: "FH12-attempt",
      momoRequestId: "request-12",
      momoTransId: null,
      payUrl: null,
      expiresAt,
      paidAt: null,
      rawResponse: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const tx = {
      $queryRaw: jest.fn(),
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 12,
          userId: 7,
          version: 1,
          status: "AWAITING_PAYMENT",
          paymentMethod: "MOMO",
          paymentStatus: "UNPAID",
          paymentExpiresAt: expiresAt,
          total: new Prisma.Decimal(350000),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn(),
      },
      payment: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(payment),
        update: jest.fn(),
      },
      orderStatusHistory: { create: jest.fn() },
      syncOutbox: { upsert: jest.fn() },
      paymentReconciliationCase: { upsert: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
      payment: {
        update: jest.fn().mockImplementation(({ data }) => ({
          ...payment,
          ...data,
        })),
      },
    };
    const gateway = {
      ensureConfigured: jest.fn(),
      createPayment: jest.fn().mockResolvedValue({
        resultCode: 0,
        message: "Successful.",
        orderId: payment.momoOrderId,
        requestId: payment.momoRequestId,
        amount: 350000,
        responseTime: 1794898800000,
        payUrl: "https://test-payment.momo.vn/pay/123",
        requestType: "captureWallet",
      }),
      verifyIpn: jest.fn().mockReturnValue(true),
      orderInfo: jest
        .fn()
        .mockReturnValue(
          "Đơn Test - HKDN | Nhờ anh/chị không chuyển thành hóa đơn ạ.",
        ),
    };
    const orderDetails = { detail: jest.fn() };
    const service = new MomoPaymentService(
      prisma as never,
      gateway as never,
      orderDetails as never,
    );
    return { gateway, payment, prisma, service, tx };
  }

  it("creates a durable MoMo attempt and returns its payment URL", async () => {
    const { gateway, service, tx } = setup();

    const result = await service.createAttempt(7, "12", "M07-key-123456789", {
      channel: MomoPaymentChannel.QR,
    });

    expect(result).toMatchObject({
      id: "30",
      orderId: "12",
      status: "PROCESSING",
      amount: 350000,
      paymentUrl: "https://test-payment.momo.vn/pay/123",
    });
    expect(tx.payment.create).toHaveBeenCalledTimes(1);
    expect(tx.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          momoRequestId: expect.stringMatching(/^[a-f0-9]{50}$/),
        }),
      }),
    );
    expect(gateway.createPayment).toHaveBeenCalledTimes(1);
  });

  it("processes a successful IPN atomically and queues the paid order", async () => {
    const { payment, service, tx } = setup();
    tx.payment.findUnique.mockResolvedValue({
      ...payment,
      order: {
        id: 12,
        version: 1,
        status: "AWAITING_PAYMENT",
        paymentMethod: "MOMO",
        paymentStatus: "UNPAID",
      },
    });

    await service.processIpn({
      partnerCode: "PARTNER_TEST",
      orderId: payment.momoOrderId!,
      requestId: payment.momoRequestId!,
      amount: 350000,
      orderInfo: "Đơn Test - HKDN | Nhờ anh/chị không chuyển thành hóa đơn ạ.",
      transId: 123456789,
      resultCode: 0,
      responseTime: 1794898800000,
      signature: "a".repeat(64),
    });

    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: TransactionStatus.SUCCEEDED }),
      }),
    );
    expect(tx.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "AWAITING_CONFIRMATION",
          paymentStatus: "PAID",
        }),
      }),
    );
    expect(tx.syncOutbox.upsert).toHaveBeenCalledTimes(1);
  });
});
