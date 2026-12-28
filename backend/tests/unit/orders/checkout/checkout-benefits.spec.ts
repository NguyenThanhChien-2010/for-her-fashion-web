import type { BirthdayVerificationService } from "../../../../src/modules/kiotviet/birthday/birthday-verification.service";
import type { MembershipBenefitsService } from "../../../../src/modules/membership/benefits/membership-benefits.service";
import type { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import { CheckoutQuoteApplicationService } from "../../../../src/modules/orders/checkout/checkout-quote-application.service";
import type { CheckoutQuoteService } from "../../../../src/modules/orders/checkout/checkout-quote.service";

describe("checkout benefits", () => {
  const prepare = jest.fn();
  const verify = jest.fn();
  const evaluate = jest.fn();
  const service = new CheckoutQuoteApplicationService(
    {} as PrismaService,
    { prepare } as unknown as CheckoutQuoteService,
    { verify } as unknown as BirthdayVerificationService,
    { evaluate } as unknown as MembershipBenefitsService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prepare.mockResolvedValue({
      items: [{ discountPercent: 0, unitPrice: 100000, originalUnitPrice: 100000 }],
      expiresAt: new Date(Date.now() + 60000),
    });
    verify.mockResolvedValue({ status: "CLEAR" });
    evaluate.mockResolvedValue({ eligible: true, discountAmount: 10000, discountPercent: 10 });
  });

  it("returns the actual member rate alongside the verified birthday offer", async () => {
    evaluate.mockResolvedValueOnce({ eligible: true, discountAmount: 5000, discountPercent: 5 });
    await expect(service.benefits(1, "3")).resolves.toEqual({ MEMBER: 5, BIRTHDAY: 10 });
  });

  it.each(["USED", "PENDING"])("hides birthday when verification is %s", async status => {
    verify.mockResolvedValue({ status });
    await expect(service.benefits(1, "3")).resolves.toEqual({ MEMBER: 10 });
    expect(evaluate).toHaveBeenCalledTimes(1);
  });

  it("can show birthday alone", async () => {
    evaluate.mockResolvedValueOnce({ eligible: false, discountAmount: 0 });
    await expect(service.benefits(1, "3")).resolves.toEqual({ BIRTHDAY: 10 });
  });

  it("skips birthday verification for a discounted product", async () => {
    prepare.mockResolvedValue({
      items: [{ discountPercent: 10, unitPrice: 90000, originalUnitPrice: 100000 }],
      expiresAt: new Date(Date.now() + 60000),
    });
    evaluate.mockResolvedValue({ eligible: false, discountAmount: 0 });
    await expect(service.benefits(1, "3")).resolves.toEqual({});
    expect(verify).not.toHaveBeenCalled();
  });
});
