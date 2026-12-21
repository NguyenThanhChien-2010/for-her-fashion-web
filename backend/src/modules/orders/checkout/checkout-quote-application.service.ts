import { BirthdayVerificationService } from "../../kiotviet/birthday/birthday-verification.service";
import { MembershipBenefitsService } from "../../membership/benefits/membership-benefits.service";
import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service";
import type { CheckoutQuoteDto } from "./checkout-quote.dto";
import { CheckoutQuoteService } from "./checkout-quote.service";

@Injectable()
export class CheckoutQuoteApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checkoutQuote: CheckoutQuoteService,
    private readonly birthdays: BirthdayVerificationService,
    private readonly membership: MembershipBenefitsService,
  ) {}

  async benefits(userId: number, id: string) {
    const { items, expiresAt } = await this.checkoutQuote.prepare(this.prisma, userId, id);
    const input = { userId, lines: items };
    const member = await this.membership.evaluate({ ...input, promotionType: "MEMBER" });
    const result: { MEMBER?: number; BIRTHDAY?: number } = {};
    if (member.eligible && member.discountAmount > 0) result.MEMBER = member.discountPercent;

    // Birthday reservation does not support orders with existing product discounts.
    if (items.every(item => item.discountPercent === 0 && item.unitPrice === item.originalUnitPrice)) {
      const birthdayVerification = await this.birthdays.verify(userId);
      if (birthdayVerification?.status === "CLEAR") {
        const birthday = await this.membership.evaluate({
          ...input, promotionType: "BIRTHDAY", birthdayVerification,
        });
        if (birthday.eligible && birthday.discountAmount > 0) result.BIRTHDAY = birthday.discountPercent;
      }
    }
    return expiresAt.getTime() > Date.now() ? result : {};
  }

  async create(userId: number, input: CheckoutQuoteDto) {
    const verification = input.promotionType === "BIRTHDAY"
      ? await this.birthdays.verify(userId) : undefined;
    return this.prisma.$transaction(
      (tx) => this.checkoutQuote.create(tx, userId, input, verification),
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );
  }
}
