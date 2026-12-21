import type { BirthdayVerificationResult } from "../../../kiotviet/birthday/birthday-verification.types";
import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from "@nestjs/common";

import { PromotionType } from "@prisma/client";
import type { Prisma } from "@prisma/client";

import {
  apiErrorPayload,
  ErrorCode,
} from "../../../../common/errors/api-error";

import { CheckoutPromotionService } from "../../checkout/checkout-promotion.service";

import type { CheckoutPromotionResult } from "../../checkout/checkout-promotion.service";

import { calculateQuoteTotals } from "../../checkout/checkout-quote.service";

import type { ValidatedOrderSnapshot } from "../snapshot/order-snapshot.types";

import type { PreparedOrderCheckout } from "./order-price-revalidation.service";

export interface RevalidatedOrderPromotion {
  promotion: CheckoutPromotionResult;
  totals: ReturnType<typeof calculateQuoteTotals>;
}

@Injectable()
export class OrderPromotionRevalidationService {
  constructor(private readonly promotions: CheckoutPromotionService) {}

  async revalidate(
    tx: Prisma.TransactionClient,
    userId: number,
    prepared: PreparedOrderCheckout,
    snapshot: ValidatedOrderSnapshot,
    birthdayVerification?: BirthdayVerificationResult,
  ): Promise<RevalidatedOrderPromotion> {
    const expected = snapshot.promotion;

    // Never accept a quote awaiting verification.
    if (expected.requiresVerification !== false) {
      return this.verificationRequired();
    }

    if (prepared.source !== expected.source) {
      return this.conflict("source");
    }

    if (prepared.expiresAt.getTime() <= Date.now()) {
      return this.conflict("expiresAt");
    }

    if (prepared.merchandiseSubtotal !== snapshot.merchandiseSubtotal) {
      return this.conflict("merchandiseSubtotal");
    }

    const current = await this.evaluatePromotion(
      tx,
      userId,
      prepared,
      expected,
      birthdayVerification,
    );

    if (current.requiresVerification !== false) {
      return this.verificationRequired();
    }

    const promotionValues = {
      promotionType: current.promotionType,
      promotionPercent: current.promotionPercent,
      promotionDiscount: current.discountAmount,
      voucherCode: current.voucherCode,
      voucherId: current.voucherId,
      voucherVersion: current.voucherVersion,
      membershipTier: current.membershipTier,
      membershipPolicyVersion: current.membershipPolicyVersion,
      memberProfileId: current.memberProfileId,
      birthdayYear: current.birthdayYear,
    };
    for (const [field, value] of Object.entries(promotionValues)) {
      if (value !== expected[field as keyof typeof promotionValues]) {
        return this.conflict(field);
      }
    }

    // Defensive invariant for birthday placement.
    // Actual source verification remains owned
    // by the M08/M09 integration.
    if (
      current.promotionType === PromotionType.BIRTHDAY &&
      (current.memberProfileId == null || current.birthdayYear == null)
    ) {
      return this.verificationRequired();
    }

    const totals = this.recalculateTotals(
      prepared.items,
      current.discountAmount,
      expected.address,
    );

    const fields = [
      "subtotal",
      "merchandiseSubtotal",
      "discountAmount",
      "shippingFee",
      "totalAmount",
    ] as const;

    for (const field of fields) {
      if (totals[field] !== snapshot[field]) {
        return this.conflict(field);
      }
    }

    // Recheck expiration after asynchronous
    // promotion evaluation.
    if (prepared.expiresAt.getTime() <= Date.now()) {
      return this.conflict("expiresAt");
    }

    // Evaluation only.
    // No order creation, birthday reservation,
    // inventory deduction or outbox writes.
    return {
      promotion: current,
      totals,
    };
  }

  private async evaluatePromotion(
    tx: Prisma.TransactionClient,
    userId: number,
    prepared: PreparedOrderCheckout,
    expected: ValidatedOrderSnapshot["promotion"],
    birthdayVerification?: BirthdayVerificationResult,
  ): Promise<CheckoutPromotionResult> {
    try {
      return await this.promotions.evaluate(
        {
          promotionType: expected.promotionType,
          voucherCode: expected.voucherCode,
        },
        prepared.merchandiseSubtotal,
        tx,
        {
          userId,
          lines: prepared.items,
          birthdayVerification,
        },
      );
    } catch (error) {
      // A previously valid promotion may no longer
      // satisfy the current business conditions.
      if (error instanceof UnprocessableEntityException) {
        return this.conflict("promotion");
      }

      // Preserve infrastructure errors and other
      // exceptions from the existing services.
      throw error;
    }
  }

  private recalculateTotals(
    items: PreparedOrderCheckout["items"],
    discountAmount: number,
    destination: ValidatedOrderSnapshot["promotion"]["address"],
  ): ReturnType<typeof calculateQuoteTotals> {
    try {
      return calculateQuoteTotals(items, discountAmount, destination);
    } catch (error) {
      if (error instanceof UnprocessableEntityException) {
        return this.conflict("totals");
      }

      throw error;
    }
  }

  private verificationRequired(): never {
    throw new UnprocessableEntityException(
      apiErrorPayload(
        ErrorCode.BUSINESS_RULE_VIOLATION,
        "Ưu đãi đang chờ xác minh. Vui lòng tạo báo giá mới.",
      ),
    );
  }

  private conflict(field: string): never {
    throw new ConflictException(
      apiErrorPayload(
        ErrorCode.CONFLICT,
        "Điều kiện ưu đãi hoặc tổng tiền đã thay đổi. Vui lòng tạo báo giá mới.",
        [
          {
            field,
            message: "Điều kiện ưu đãi không còn phù hợp với báo giá.",
          },
        ],
      ),
    );
  }
}
