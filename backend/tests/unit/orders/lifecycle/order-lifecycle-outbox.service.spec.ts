import { InternalServerErrorException } from "@nestjs/common";
import { DeliveryStatus, type Prisma } from "@prisma/client";
import type { LifecyclePersistenceResult } from "../../../../src/modules/orders/lifecycle/order-lifecycle-persistence.service";
import { OrderLifecycleOutboxService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-outbox.service";
import { buildOrderLifecycleEvents } from "../../../../src/modules/orders/lifecycle/order-lifecycle-event.contract";

function cancellation(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return {
    changed: true,
    orderId: 1,
    previousVersion: 3,
    version: 4,
    fromStatus: "CONFIRMED",
    toStatus: "CANCELLED",
    deliveryStatus: DeliveryStatus.NOT_SHIPPED,
    reason: "Verified cancellation",
    historySource: "KIOTVIET",
    requiresReturnReconciliation: false,
    ...overrides,
  };
}

describe("M06 lifecycle outbox", () => {
  const service = new OrderLifecycleOutboxService();
  const create = jest.fn();
  const tx = { eventOutbox: { create } } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    jest.resetAllMocks();
    create.mockResolvedValue({ id: BigInt(1) });
  });

  it("writes both operational cancellation events in order", async () => {
    const result = cancellation();
    const events = buildOrderLifecycleEvents(result);
    expect(await service.record(tx, result)).toBe(2);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenNthCalledWith(1, { data: events[0] });
    expect(create).toHaveBeenNthCalledWith(2, { data: events[1] });
  });

  it("writes only OrderCancelled for payment expiry", async () => {
    const result = cancellation({
      fromStatus: "AWAITING_PAYMENT",
      historySource: "SYSTEM",
      reason: "Payment expired",
    });
    expect(await service.record(tx, result)).toBe(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      data: buildOrderLifecycleEvents(result)[0],
    });
  });

  it("writes final unsuccessful delivery event", async () => {
    const result = cancellation({
      fromStatus: "SHIPPING",
      toStatus: "DELIVERY_UNSUCCESSFUL",
      deliveryStatus: DeliveryStatus.RETURNED,
      reason: null,
      requiresReturnReconciliation: true,
    });
    expect(await service.record(tx, result)).toBe(1);
    expect(create).toHaveBeenCalledWith({
      data: buildOrderLifecycleEvents(result)[0],
    });
  });

  it.each([true, false])(
    "skips delivery-only events (changed=%p)",
    async (changed) => {
      const result = cancellation({
        changed,
        version: changed ? 4 : 3,
        fromStatus: "SHIPPING",
        toStatus: "SHIPPING",
        deliveryStatus: DeliveryStatus.FAILED,
        reason: null,
      });
      expect(await service.record(tx, result)).toBe(0);
      expect(create).not.toHaveBeenCalled();
    },
  );

  it("rejects invalid transitions before writing", async () => {
    await expect(
      service.record(tx, cancellation({ orderId: 0 })),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(create).not.toHaveBeenCalled();
  });

  it("propagates first write failure and stops", async () => {
    const error = new Error("First event failed");
    create.mockRejectedValueOnce(error);
    await expect(service.record(tx, cancellation())).rejects.toBe(error);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("propagates second write failure to the transaction owner", async () => {
    const error = new Error("Second event failed");
    create
      .mockResolvedValueOnce({ id: BigInt(1) })
      .mockRejectedValueOnce(error);
    await expect(service.record(tx, cancellation())).rejects.toBe(error);
    expect(create).toHaveBeenCalledTimes(2);
  });
});
