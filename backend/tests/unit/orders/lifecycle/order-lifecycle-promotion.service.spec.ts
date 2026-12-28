import { ConflictException } from "@nestjs/common";
import { DeliveryStatus, type Prisma } from "@prisma/client";
import type { MembershipBenefitsService } from "../../../../src/modules/membership/benefits/membership-benefits.service";
import { OrderLifecyclePromotionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-promotion.service";
import type { LifecyclePersistenceResult } from "../../../../src/modules/orders/lifecycle/order-lifecycle-persistence.service";

const transition: LifecyclePersistenceResult = {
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
};

function fixture() {
  const order = {
    status: "CANCELLED",
    version: 4,
    paymentStatus: "UNPAID",
    paymentMethod: "MOMO",
    deliveryStatus: "NOT_SHIPPED",
    deliveredAt: null,
    promotionType: "BIRTHDAY",
    birthdayUsage: { status: "HELD", activeSlot: 1, sourceInvoiceId: null },
  };
  const findUnique = jest.fn().mockResolvedValue(order);
  const releaseBirthday = jest.fn().mockResolvedValue(true);
  const tx = { order: { findUnique } } as unknown as Prisma.TransactionClient;
  const service = new OrderLifecyclePromotionService({
    releaseBirthday,
  } as unknown as MembershipBenefitsService);
  return { service, tx, order, findUnique, releaseBirthday };
}

describe("M06 lifecycle promotion adapter", () => {
  it("delegates eligible held birthday release using the same transaction", async () => {
    const { service, tx, releaseBirthday } = fixture();
    await expect(
      service.apply(tx, transition, "VERIFIED_LOCAL_ONLY"),
    ).resolves.toBe("BIRTHDAY_RELEASED");
    expect(releaseBirthday).toHaveBeenCalledTimes(1);
    expect(releaseBirthday).toHaveBeenCalledWith(tx, 1);
  });
  it.each(["UNKNOWN", "VERIFIED_KIOTVIET"] as const)(
    "defers source %s",
    async (source) => {
      const { service, tx, findUnique, releaseBirthday } = fixture();
      await expect(service.apply(tx, transition, source)).resolves.toBe(
        "REVIEW_REQUIRED",
      );
      expect(findUnique).not.toHaveBeenCalled();
      expect(releaseBirthday).not.toHaveBeenCalled();
    },
  );
  it("rejects paid orders", async () => {
    const { service, tx, order, releaseBirthday } = fixture();
    order.paymentStatus = "PAID";
    await expect(
      service.apply(tx, transition, "VERIFIED_LOCAL_ONLY"),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(releaseBirthday).not.toHaveBeenCalled();
  });
  it("rejects stale order versions", async () => {
    const { service, tx, order } = fixture();
    order.version = 5;
    await expect(
      service.apply(tx, transition, "VERIFIED_LOCAL_ONLY"),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it.each(["USED", "RELEASED", "PENDING_VERIFICATION"])(
    "does not release %s usage",
    async (status) => {
      const { service, tx, order, releaseBirthday } = fixture();
      order.birthdayUsage.status = status;
      await expect(
        service.apply(tx, transition, "VERIFIED_LOCAL_ONLY"),
      ).resolves.toBe("REVIEW_REQUIRED");
      expect(releaseBirthday).not.toHaveBeenCalled();
    },
  );
  it("does not report success when M09 returns false", async () => {
    const { service, tx, releaseBirthday } = fixture();
    releaseBirthday.mockResolvedValue(false);
    await expect(
      service.apply(tx, transition, "VERIFIED_LOCAL_ONLY"),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it("propagates M09 failure", async () => {
    const { service, tx, releaseBirthday } = fixture();
    const error = new Error("M09 failure");
    releaseBirthday.mockRejectedValue(error);
    await expect(
      service.apply(tx, transition, "VERIFIED_LOCAL_ONLY"),
    ).rejects.toBe(error);
  });
});
