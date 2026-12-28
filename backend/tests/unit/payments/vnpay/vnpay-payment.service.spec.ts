import { PaymentMethod, PaymentStatus, Prisma } from "@prisma/client";

import { VnpayPaymentService } from "../../../../src/modules/payments/vnpay/vnpay-payment.service";

describe("VnpayPaymentService mock confirmation", () => {
  it("marks the customer's VNPay order paid and queues KiotViet", async () => {
    const payment = {
      id: 40,
      orderId: 12,
      method: PaymentMethod.VNPAY,
      status: "PENDING",
      amount: new Prisma.Decimal(450000),
      vnpTxnRef: "FH12-test-reference",
      vnpTransactionNo: null,
      order: {
        id: 12,
        userId: 7,
        version: 1,
        paymentMethod: PaymentMethod.VNPAY,
        paymentStatus: PaymentStatus.UNPAID,
        status: "AWAITING_PAYMENT",
      },
    };
    const tx = {
      $queryRaw: jest.fn(),
      payment: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce(payment)
          .mockResolvedValueOnce(null),
        update: jest.fn(),
      },
      order: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn(),
      },
      orderStatusHistory: { create: jest.fn() },
      syncOutbox: { upsert: jest.fn() },
      paymentReconciliationCase: { upsert: jest.fn() },
    };
    const prisma = {
      payment: {
        findFirst: jest.fn().mockResolvedValue(payment),
      },
      $transaction: jest.fn(
        async (callback: (client: typeof tx) => unknown) => callback(tx),
      ),
    };
    const gateway = { ensureMockEnabled: jest.fn() };
    const service = new VnpayPaymentService(prisma as never, gateway as never);

    await expect(
      service.confirmMockPayment(7, "12", "vnpay-confirm-key-0001", {
        transactionNo: "15765668",
      }),
    ).resolves.toEqual({
      RspCode: "00",
      Message: "Confirm success",
      orderId: "12",
      success: true,
      transactionNo: "15765668",
    });

    expect(gateway.ensureMockEnabled).toHaveBeenCalledTimes(1);
    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "SUCCEEDED",
          providerTransactionKey: "VNPAY:15765668",
        }),
      }),
    );
    expect(tx.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paymentStatus: PaymentStatus.PAID,
          status: "AWAITING_CONFIRMATION",
        }),
      }),
    );
    expect(tx.syncOutbox.upsert).toHaveBeenCalledTimes(1);
  });
});
