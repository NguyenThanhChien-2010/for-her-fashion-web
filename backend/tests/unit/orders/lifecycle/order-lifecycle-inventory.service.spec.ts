import { BadRequestException, ConflictException } from "@nestjs/common";
import { DeliveryStatus, InventoryReason, type Prisma } from "@prisma/client";
import type { OrderInventoryService } from "../../../../src/modules/inventory/orders/order-inventory.service";
import { OrderLifecycleInventoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-inventory.service";
import type { LifecyclePersistenceResult } from "../../../../src/modules/orders/lifecycle/order-lifecycle-persistence.service";

function expired(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return {
    changed: true,
    orderId: 1,
    previousVersion: 3,
    version: 4,
    fromStatus: "AWAITING_PAYMENT",
    toStatus: "CANCELLED",
    deliveryStatus: DeliveryStatus.NOT_SHIPPED,
    reason: "Payment expired",
    historySource: "SYSTEM",
    requiresReturnReconciliation: false,
    ...overrides,
  };
}

describe("M06 lifecycle inventory adapter", () => {
  const releaseForOrder = jest.fn();
  const service = new OrderLifecycleInventoryService({
    releaseForOrder,
  } as unknown as OrderInventoryService);
  const tx = {} as Prisma.TransactionClient;

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("delegates eligible expiry to M03 with the original transaction", async () => {
    const movements = [{ replayed: false }];
    releaseForOrder.mockResolvedValue(movements);
    const result = await service.apply(tx, expired(), "VERIFIED_LOCAL_ONLY");
    expect(releaseForOrder).toHaveBeenCalledTimes(1);
    expect(releaseForOrder).toHaveBeenCalledWith(
      tx,
      1,
      InventoryReason.PAYMENT_EXPIRED,
      "VERIFIED_LOCAL_ONLY",
    );
    expect(result.decision).toBe("LOCAL_RELEASE_ELIGIBLE");
    expect(result.movements).toBe(movements);
  });

  it.each(["UNKNOWN", "VERIFIED_KIOTVIET"] as const)(
    "defers expiry with %s source",
    async (source) => {
      expect(await service.apply(tx, expired(), source)).toEqual({
        decision: "CANCELLATION_RECONCILIATION_REQUIRED",
        movements: [],
      });
      expect(releaseForOrder).not.toHaveBeenCalled();
    },
  );

  it.each(["UNKNOWN", "VERIFIED_KIOTVIET", "VERIFIED_LOCAL_ONLY"] as const)(
    "does not release operational cancellation with %s",
    async (source) => {
      const transition = expired({
        fromStatus: "CONFIRMED",
        historySource: "KIOTVIET",
        reason: "Source cancelled",
      });
      expect((await service.apply(tx, transition, source)).decision).toBe(
        "CANCELLATION_RECONCILIATION_REQUIRED",
      );
      expect(releaseForOrder).not.toHaveBeenCalled();
    },
  );

  it("defers finalized returns to reconciliation", async () => {
    const transition = expired({
      fromStatus: "SHIPPING",
      toStatus: "DELIVERY_UNSUCCESSFUL",
      deliveryStatus: DeliveryStatus.RETURNED,
      reason: null,
      historySource: "KIOTVIET",
      requiresReturnReconciliation: true,
    });
    expect(
      (await service.apply(tx, transition, "VERIFIED_KIOTVIET")).decision,
    ).toBe("RETURN_RECONCILIATION_REQUIRED");
    expect(releaseForOrder).not.toHaveBeenCalled();
  });

  it("does not release stock for delivery-only changes", async () => {
    const transition = expired({
      fromStatus: "SHIPPING",
      toStatus: "SHIPPING",
      deliveryStatus: DeliveryStatus.FAILED,
      reason: null,
      historySource: "KIOTVIET",
    });
    expect(
      (await service.apply(tx, transition, "VERIFIED_KIOTVIET")).decision,
    ).toBe("NONE");
    expect(releaseForOrder).not.toHaveBeenCalled();
  });

  it("rejects invalid source disposition", async () => {
    await expect(
      service.apply(tx, expired(), "INVALID" as "UNKNOWN"),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(releaseForOrder).not.toHaveBeenCalled();
  });

  it("propagates M03 conflicts without swallowing them", async () => {
    const failure = new ConflictException("Source reconciliation required");
    releaseForOrder.mockRejectedValue(failure);
    await expect(
      service.apply(tx, expired(), "VERIFIED_LOCAL_ONLY"),
    ).rejects.toBe(failure);
  });
});
