import { defaultTierRules } from '../../../../src/modules/membership/shared/membership.rules';
import { LoyaltyEntryType, Prisma } from '@prisma/client';

import { PrismaService } from '../../../../src/modules/prisma/prisma.service';
import { MembershipPolicyService } from '../../../../src/modules/membership/policy/membership-policy.service';
import { MembershipInactivityService } from '../../../../src/modules/membership/inactivity/membership-inactivity.service';

const now = new Date('2026-12-08T02:00:00.000Z');
const lastRevenueAt = new Date('2026-06-08T02:00:00.000Z');

function profile(revenueAt = lastRevenueAt) {
  return {
    id: 15,
    userId: 7,
    tierId: 3,
    accumulatedTierId: 3,
    totalSpent: new Prisma.Decimal(35_000_000),
    points: 0,
    version: 4,
    tier: { id: 3, name: 'SUPER_VIP' },
    accumulatedTier: { id: 3, name: 'SUPER_VIP' },
    loyaltyEntries: [
      { id: 91, type: LoyaltyEntryType.EARN, occurredAt: revenueAt },
    ],
  };
}

function setup(currentProfile = profile()) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ version: currentProfile.version }]),
    memberProfile: {
      findUniqueOrThrow: jest.fn().mockResolvedValue(currentProfile),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    loyaltyEntry: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 901 }),
    },
    membershipTier: {
      findFirst: jest.fn().mockResolvedValue({ id: 2 }),
    },
    auditLog: { create: jest.fn() },
  };
  const prisma = {
    memberProfile: { findMany: jest.fn().mockResolvedValue([currentProfile]) },
    $transaction: jest.fn(
      (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    ),
  } as unknown as PrismaService;
  const policies = {
    getCurrent: jest.fn().mockResolvedValue({
      tiers: defaultTierRules,
      inactivityDowngradeEnabled: true,
      inactivityDowngradeMonths: 6,
    }),
  } as unknown as MembershipPolicyService;
  return {
    service: new MembershipInactivityService(prisma, policies),
    tx,
  };
}

describe('MembershipInactivityService', () => {
  it('downgrades the effective tier by one after six inactive months', async () => {
    const { service, tx } = setup();

    await expect(service.runDueDowngrades(now)).resolves.toBe(1);
    expect(tx.memberProfile.updateMany).toHaveBeenCalledWith({
      where: { id: 15, version: 4, tierId: 3 },
      data: { tierId: 2, version: { increment: 1 } },
    });
    expect(tx.loyaltyEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        sourceSystem: 'M09',
        sourceEventKey: 'INACTIVITY:91',
        type: LoyaltyEntryType.ADJUST,
        tierBefore: 'SUPER_VIP',
        tierAfter: 'VIP',
        spentDelta: 0,
      }),
    });
  });

  it('does not downgrade when a newer revenue event exists', async () => {
    const recent = profile(new Date('2026-10-01T00:00:00.000Z'));
    const { service, tx } = setup(recent);

    await expect(service.runDueDowngrades(now)).resolves.toBe(0);
    expect(tx.memberProfile.updateMany).not.toHaveBeenCalled();
    expect(tx.loyaltyEntry.create).not.toHaveBeenCalled();
  });

  it('does not repeat a downgrade for the same last revenue event', async () => {
    const { service, tx } = setup();
    tx.loyaltyEntry.findUnique.mockResolvedValue({ id: 902 });

    await expect(service.runDueDowngrades(now)).resolves.toBe(0);
    expect(tx.memberProfile.updateMany).not.toHaveBeenCalled();
  });
});
