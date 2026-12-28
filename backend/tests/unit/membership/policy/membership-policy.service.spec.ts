import {
  ConflictException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";

import { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import { MembershipPolicyService } from "../../../../src/modules/membership/policy/membership-policy.service";

const tiers = [
  {
    tier: "LOYAL" as const,
    threshold: 10_000_000,
    regularDiscountPercent: 5,
    birthdayDiscountPercent: 10,
  },
  {
    tier: "VIP" as const,
    threshold: 20_000_000,
    regularDiscountPercent: 10,
    birthdayDiscountPercent: 15,
  },
  {
    tier: "SUPER_VIP" as const,
    threshold: 30_000_000,
    regularDiscountPercent: 15,
    birthdayDiscountPercent: 20,
  },
];

describe("MembershipPolicyService", () => {
  it("returns the default version when no stored policy exists", async () => {
    const prisma = {
      membershipPolicy: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new MembershipPolicyService(prisma);

    await expect(service.getCurrent()).resolves.toMatchObject({
      version: 1,
      tiers,
      inactivityDowngradeEnabled: true,
      inactivityDowngradeMonths: 6,
    });
  });

  it("preserves custom display names without changing tier identity", async () => {
    const custom = tiers.map((rule, index) => ({ ...rule, displayName: `  Custom ${index}  ` }));
    const stored = { version: 2, birthdayDaysBefore: 15, birthdayDaysAfter: 15,
      unrankedBirthdayThreshold: new Prisma.Decimal(3000000), unrankedBirthdayPercent: new Prisma.Decimal(10), tierRules: custom };
    const prisma = { membershipPolicy: { findFirst: jest.fn().mockResolvedValue(stored) } } as unknown as PrismaService;
    const policy = await new MembershipPolicyService(prisma).getCurrent();
    expect(policy.tiers.map((rule) => rule.displayName)).toEqual(["Custom 0", "Custom 1", "Custom 2"]);
    expect(policy.tiers.map((rule) => rule.tier)).toEqual(["LOYAL", "VIP", "SUPER_VIP"]);
  });

  it("loads an additional tier with its own discounts", async () => {
    const extra = { tier: "TIER_DIAMOND", displayName: "Diamond", threshold: 50000000, regularDiscountPercent: 25, birthdayDiscountPercent: 30 };
    const stored = { version: 3, birthdayDaysBefore: 15, birthdayDaysAfter: 15,
      unrankedBirthdayThreshold: new Prisma.Decimal(3000000), unrankedBirthdayPercent: new Prisma.Decimal(10), tierRules: [...tiers, extra] };
    const prisma = { membershipPolicy: { findFirst: jest.fn().mockResolvedValue(stored) } } as unknown as PrismaService;
    const result = await new MembershipPolicyService(prisma).getCurrent();
    expect(result.tiers).toHaveLength(4);
    expect(result.tiers[3]).toEqual(extra);
  });

  it("rejects missing, duplicated or non-increasing tier rules", async () => {
    const service = new MembershipPolicyService({} as PrismaService);
    await expect(
      service.update(1, {
        version: 1,
        reason: "Sai cấu hình",
        tiers: [tiers[0], tiers[0], tiers[2]],
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("rejects an update based on a stale policy version", async () => {
    const stored = {
      version: 4,
      birthdayDaysBefore: 15,
      birthdayDaysAfter: 15,
      unrankedBirthdayThreshold: new Prisma.Decimal(3_000_000),
      unrankedBirthdayPercent: new Prisma.Decimal(10),
      tierRules: tiers,
    };
    const tx = {
      membershipPolicy: { findFirst: jest.fn().mockResolvedValue(stored) },
    };
    const prisma = {
      $transaction: jest.fn(
        (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
      ),
    } as unknown as PrismaService;
    const service = new MembershipPolicyService(prisma);

    await expect(
      service.update(1, { version: 3, tiers, reason: "Cập nhật chính sách" }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
