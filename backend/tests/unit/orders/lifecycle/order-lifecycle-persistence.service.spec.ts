import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";

import {
  DeliveryStatus,
  PaymentMethod,
  PaymentStatus,
  type Prisma,
} from "@prisma/client";

import {
  lifecycleOrderSelect,
  OrderLifecyclePersistenceService,
  type LifecycleOrder,
} from "../../../../src/modules/orders/lifecycle/order-lifecycle-persistence.service";

const now = new Date("2026-12-01T09:00:00Z");

function row(overrides: Partial<LifecycleOrder> = {}): LifecycleOrder {
  return {
    id: 1,
    version: 3,
    status: "AWAITING_CONFIRMATION",
    deliveryStatus: DeliveryStatus.NOT_SHIPPED,
    paymentMethod: PaymentMethod.COD,
    paymentStatus: PaymentStatus.UNPAID,
    paymentExpiresAt: null,
    deliveredAt: null,
    deliveryUnsuccessfulAt: null,
    cancelReason: null,
    updatedAt: now,
    ...overrides,
  };
}

const kiot = {
  source: "KIOTVIET",
  verified: true,
  reason: "Verified cancellation",
} as const;

const expired = {
  source: "PAYMENT_EXPIRED",
  verified: true,
  paymentOutcome: "NOT_COLLECTED",
  now,
} as const;

const failed = {
  source: "KIOTVIET",
  verified: true,
  kind: "FAILED",
  occurredAt: now,
} as const;

const received = {
  ...failed,
  kind: "RETURN_RECEIVED",
  deliveryTerminated: true,
  receiptVerified: true,
} as const;

function shipping(overrides: Partial<LifecycleOrder> = {}): LifecycleOrder {
  return row({
    status: "SHIPPING",
    deliveryStatus: DeliveryStatus.IN_TRANSIT,
    ...overrides,
  });
}

describe("M06 order lifecycle persistence", () => {
  const service = new OrderLifecyclePersistenceService();

  const findUnique = jest.fn();
  const updateMany = jest.fn();

  const tx = {
    order: { findUnique, updateMany },
  } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    jest.resetAllMocks();
    findUnique.mockResolvedValue(row());
    updateMany.mockResolvedValue({ count: 1 });
  });

  it("persists cancellation with a guarded version increment", async () => {
    const result = await service.cancel(tx, 1, 3, kiot);

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      select: lifecycleOrderSelect,
    });

    expect(updateMany).toHaveBeenCalledWith({
      where: row(),
      data: {
        status: "CANCELLED",
        cancelReason: kiot.reason,
        version: { increment: 1 },
      },
    });

    expect(result).toEqual({
      changed: true,
      orderId: 1,
      previousVersion: 3,
      version: 4,
      fromStatus: "AWAITING_CONFIRMATION",
      toStatus: "CANCELLED",
      deliveryStatus: DeliveryStatus.NOT_SHIPPED,
      reason: kiot.reason,
      historySource: "KIOTVIET",
      requiresReturnReconciliation: false,
    });
  });

  it("does not overwrite payment information for a paid order", async () => {
    findUnique.mockResolvedValue(
      row({
        paymentMethod: PaymentMethod.MOMO,
        paymentStatus: PaymentStatus.PAID,
      }),
    );

    await service.cancel(tx, 1, 3, kiot);

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: "CANCELLED",
          cancelReason: kiot.reason,
          version: { increment: 1 },
        },
      }),
    );
  });

  it("persists verified payment expiry", async () => {
    findUnique.mockResolvedValue(
      row({
        status: "AWAITING_PAYMENT",
        paymentMethod: PaymentMethod.MOMO,
        paymentExpiresAt: now,
      }),
    );

    const result = await service.cancel(tx, 1, 3, expired);

    expect(result.historySource).toBe("SYSTEM");
    expect(result.reason).toBe("Payment expired");
    expect(result.version).toBe(4);
  });

  it.each([null, row({ id: 2 })])(
    "rejects missing or mismatched order %j",
    async (value) => {
      findUnique.mockResolvedValue(value);

      await expect(service.cancel(tx, 1, 3, kiot)).rejects.toBeInstanceOf(
        NotFoundException,
      );

      expect(updateMany).not.toHaveBeenCalled();
    },
  );

  it.each<[number, number]>([
    [0, 3],
    [-1, 3],
    [1.5, 3],
    [2147483648, 3],
    [1, 0],
    [1, 2147483648],
  ])("rejects invalid ID/version %p %p", async (id, version) => {
    await expect(service.cancel(tx, id, version, kiot)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(findUnique).not.toHaveBeenCalled();
  });

  it("rejects a stale expected version", async () => {
    await expect(service.cancel(tx, 1, 2, kiot)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects a concurrent update", async () => {
    updateMany.mockResolvedValue({ count: 0 });

    await expect(service.cancel(tx, 1, 3, kiot)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects an inconsistent affected-row count", async () => {
    updateMany.mockResolvedValue({ count: 2 });

    await expect(service.cancel(tx, 1, 3, kiot)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects version overflow", async () => {
    findUnique.mockResolvedValue(
      row({
        version: 2147483647,
      }),
    );

    await expect(
      service.cancel(tx, 1, 2147483647, kiot),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects an oversized cancellation reason", async () => {
    await expect(
      service.cancel(tx, 1, 3, {
        ...kiot,
        reason: "a".repeat(256),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(updateMany).not.toHaveBeenCalled();
  });

  it("accepts a cancellation reason at the storage limit", async () => {
    const reason = "a".repeat(255);

    const result = await service.cancel(tx, 1, 3, {
      ...kiot,
      reason,
    });

    expect(result.reason).toBe(reason);
  });

  it("rejects cancellation after previous delivery failure", async () => {
    findUnique.mockResolvedValue(
      row({
        deliveryUnsuccessfulAt: now,
      }),
    );

    await expect(service.cancel(tx, 1, 3, kiot)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects cancellation when rules reject the evidence", async () => {
    await expect(
      service.cancel(tx, 1, 3, {
        ...kiot,
        verified: false,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(updateMany).not.toHaveBeenCalled();
  });

  it("persists failed delivery without terminating the order", async () => {
    findUnique.mockResolvedValue(shipping());

    const result = await service.recordDeliveryFailure(tx, 1, 3, failed);

    expect(updateMany).toHaveBeenCalledWith({
      where: shipping(),
      data: {
        status: "SHIPPING",
        deliveryStatus: DeliveryStatus.FAILED,
        deliveryUnsuccessfulAt: null,
        version: { increment: 1 },
      },
    });

    expect(result.changed).toBe(true);
    expect(result.toStatus).toBe("SHIPPING");
    expect(result.version).toBe(4);
    expect(result.requiresReturnReconciliation).toBe(false);
  });

  it("does not increment version for unchanged failed delivery", async () => {
    findUnique.mockResolvedValue(
      shipping({
        deliveryStatus: DeliveryStatus.FAILED,
      }),
    );

    const result = await service.recordDeliveryFailure(tx, 1, 3, failed);

    expect(result.changed).toBe(false);
    expect(result.version).toBe(3);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("persists returning delivery independently of order status", async () => {
    findUnique.mockResolvedValue(shipping());

    const result = await service.recordDeliveryFailure(tx, 1, 3, {
      ...failed,
      kind: "RETURNING",
    });

    expect(result.toStatus).toBe("SHIPPING");
    expect(result.deliveryStatus).toBe(DeliveryStatus.RETURNING);
    expect(result.version).toBe(4);
  });

  it("finalizes verified return receipt", async () => {
    const current = shipping({
      deliveryStatus: DeliveryStatus.RETURNING,
    });

    findUnique.mockResolvedValue(current);

    const result = await service.recordDeliveryFailure(tx, 1, 3, received);

    expect(updateMany).toHaveBeenCalledWith({
      where: current,
      data: {
        status: "DELIVERY_UNSUCCESSFUL",
        deliveryStatus: DeliveryStatus.RETURNED,
        deliveryUnsuccessfulAt: now,
        version: { increment: 1 },
      },
    });

    expect(result.toStatus).toBe("DELIVERY_UNSUCCESSFUL");

    expect(result.requiresReturnReconciliation).toBe(true);
  });

  it("rejects an unverified return receipt before writing", async () => {
    findUnique.mockResolvedValue(shipping());

    await expect(
      service.recordDeliveryFailure(tx, 1, 3, {
        ...received,
        receiptVerified: false,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(updateMany).not.toHaveBeenCalled();
  });

  it("propagates repository errors", async () => {
    const failure = new Error("Repository failure");

    updateMany.mockRejectedValueOnce(failure);

    await expect(service.cancel(tx, 1, 3, kiot)).rejects.toBe(failure);
  });
});
