import { ConflictException, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { MembershipBenefitsService } from "../../membership/benefits/membership-benefits.service";
import type { LifecyclePersistenceResult } from "./order-lifecycle-persistence.service";
import {
  evaluateLifecycleEffects,
  type InventorySourceDisposition,
} from "./order-lifecycle-effects.policy";

export type LifecyclePromotionResult =
  "NONE" | "REVIEW_REQUIRED" | "BIRTHDAY_RELEASED";

/** Internal adapter only. Requires trusted payment/source verification and
 * the caller's order lock and transaction. Not a source verification service.
 */
@Injectable()
export class OrderLifecyclePromotionService {
  constructor(private readonly membership: MembershipBenefitsService) {}

  async apply(
    tx: Prisma.TransactionClient,
    transition: Readonly<LifecyclePersistenceResult>,
    disposition: InventorySourceDisposition,
  ): Promise<LifecyclePromotionResult> {
    const effects = evaluateLifecycleEffects(transition, disposition);
    if (effects.promotion === "NONE") return "NONE";
    if (effects.inventory !== "LOCAL_RELEASE_ELIGIBLE")
      return "REVIEW_REQUIRED";

    const order = await tx.order.findUnique({
      where: { id: transition.orderId },
      select: {
        status: true,
        version: true,
        paymentStatus: true,
        paymentMethod: true,
        deliveryStatus: true,
        deliveredAt: true,
        promotionType: true,
        birthdayUsage: {
          select: { status: true, activeSlot: true, sourceInvoiceId: true },
        },
      },
    });
    if (
      order?.status !== "CANCELLED" ||
      order.version !== transition.version ||
      order.paymentStatus !== "UNPAID" ||
      (order.paymentMethod !== "MOMO" && order.paymentMethod !== "VNPAY") ||
      order.deliveryStatus !== "NOT_SHIPPED" ||
      order.deliveredAt !== null
    ) {
      throw new ConflictException("Promotion cancellation state changed.");
    }
    const usage = order.birthdayUsage;
    if (order.promotionType !== "BIRTHDAY") {
      if (usage) return "REVIEW_REQUIRED";
      return "NONE";
    }
    if (
      usage?.status !== "HELD" ||
      usage.activeSlot !== 1 ||
      usage.sourceInvoiceId !== null
    )
      return "REVIEW_REQUIRED";
    const released = await this.membership.releaseBirthday(
      tx,
      transition.orderId,
    );
    if (!released)
      throw new ConflictException("Birthday release was not applied.");
    return "BIRTHDAY_RELEASED";
  }
}
