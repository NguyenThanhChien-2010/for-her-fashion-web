import { InternalServerErrorException } from "@nestjs/common";

import { DeliveryStatus, StatusSource, type Prisma } from "@prisma/client";

import type { LifecyclePersistenceResult } from "../../../../src/modules/orders/lifecycle/order-lifecycle-persistence.service";

import { OrderLifecycleHistoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-history.service";

function cancellation(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return {
    changed: true,
    orderId: 1,
    previousVersion: 3,
    version: 4,
    fromStatus: "AWAITING_CONFIRMATION",
    toStatus: "CANCELLED",
    deliveryStatus: DeliveryStatus.NOT_SHIPPED,
    reason: "Verified cancellation",
    historySource: "KIOTVIET",
    requiresReturnReconciliation: false,
    ...overrides,
  };
}

function delivery(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return cancellation({
    fromStatus: "SHIPPING",
    toStatus: "DELIVERY_UNSUCCESSFUL",
    deliveryStatus: DeliveryStatus.RETURNED,
    reason: null,
    requiresReturnReconciliation: true,
    ...overrides,
  });
}

describe("M06 lifecycle history", () => {
  const service = new OrderLifecycleHistoryService();
  const create = jest.fn();

  const tx = {
    orderStatusHistory: { create },
  } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    jest.resetAllMocks();
    create.mockResolvedValue({ id: 1 });
  });

  it.each(["AWAITING_CONFIRMATION", "CONFIRMED"])(
    "records operational cancellation from %s",
    async (fromStatus) => {
      expect(await service.record(tx, cancellation({ fromStatus }))).toBe(true);

      expect(create).toHaveBeenCalledTimes(1);

      expect(create).toHaveBeenCalledWith({
        data: {
          orderId: 1,
          fromStatus,
          toStatus: "CANCELLED",
          source: StatusSource.KIOTVIET,
          actorId: null,
          note: "Verified cancellation",
        },
      });
    },
  );

  it("records payment expiry as SYSTEM history", async () => {
    expect(
      await service.record(
        tx,
        cancellation({
          fromStatus: "AWAITING_PAYMENT",
          historySource: "SYSTEM",
          reason: "Payment expired",
        }),
      ),
    ).toBe(true);

    expect(create).toHaveBeenCalledWith({
      data: {
        orderId: 1,
        fromStatus: "AWAITING_PAYMENT",
        toStatus: "CANCELLED",
        source: StatusSource.SYSTEM,
        actorId: null,
        note: "Payment expired",
      },
    });
  });

  it("records final unsuccessful delivery", async () => {
    expect(await service.record(tx, delivery())).toBe(true);

    expect(create).toHaveBeenCalledWith({
      data: {
        orderId: 1,
        fromStatus: "SHIPPING",
        toStatus: "DELIVERY_UNSUCCESSFUL",
        source: StatusSource.KIOTVIET,
        actorId: null,
        note: null,
      },
    });
  });

  it.each([DeliveryStatus.FAILED, DeliveryStatus.RETURNING])(
    "does not create false status history for %s",
    async (deliveryStatus) => {
      expect(
        await service.record(
          tx,
          delivery({
            toStatus: "SHIPPING",
            deliveryStatus,
            requiresReturnReconciliation: false,
          }),
        ),
      ).toBe(false);

      expect(create).not.toHaveBeenCalled();
    },
  );

  it("does not write history for an unchanged delivery", async () => {
    expect(
      await service.record(
        tx,
        delivery({
          changed: false,
          version: 3,
          toStatus: "SHIPPING",
          deliveryStatus: DeliveryStatus.FAILED,
          requiresReturnReconciliation: false,
        }),
      ),
    ).toBe(false);

    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    { orderId: 0 },
    { orderId: 2147483648 },
    { previousVersion: 0 },
    { version: 3 },
    { version: 5 },
    { version: 2147483648 },
  ])("rejects inconsistent identity/version %j", async (overrides) => {
    await expect(
      service.record(tx, cancellation(overrides)),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    { fromStatus: "DELIVERED" },
    { fromStatus: "SHIPPING" },
    { fromStatus: "AWAITING_PAYMENT" },
    { historySource: "SYSTEM" as const },
    { reason: null },
    { reason: " " },
    { reason: "a".repeat(256) },
    { deliveryStatus: DeliveryStatus.IN_TRANSIT },
    { requiresReturnReconciliation: true },
  ])("rejects inconsistent cancellation %j", async (overrides) => {
    await expect(
      service.record(tx, cancellation(overrides)),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    { fromStatus: "DELIVERED" },
    { deliveryStatus: DeliveryStatus.FAILED },
    { historySource: "SYSTEM" as const },
    { requiresReturnReconciliation: false },
    { reason: "Unexpected note" },
  ])("rejects inconsistent unsuccessful delivery %j", async (overrides) => {
    await expect(
      service.record(tx, delivery(overrides)),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    expect(create).not.toHaveBeenCalled();
  });

  it("rejects an unchanged result with different order statuses", async () => {
    await expect(
      service.record(
        tx,
        cancellation({
          changed: false,
          version: 3,
        }),
      ),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    expect(create).not.toHaveBeenCalled();
  });

  it("rejects an unsupported status transition", async () => {
    await expect(
      service.record(
        tx,
        cancellation({
          toStatus: "DELIVERED",
        }),
      ),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    expect(create).not.toHaveBeenCalled();
  });

  it("rejects inconsistent delivery-only history", async () => {
    await expect(
      service.record(
        tx,
        delivery({
          toStatus: "SHIPPING",
          deliveryStatus: DeliveryStatus.FAILED,
          requiresReturnReconciliation: true,
        }),
      ),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    expect(create).not.toHaveBeenCalled();
  });

  it("propagates history repository failure to the transaction owner", async () => {
    const failure = new Error("History write failure");

    create.mockRejectedValueOnce(failure);

    await expect(service.record(tx, cancellation())).rejects.toBe(failure);
  });
});
