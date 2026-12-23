import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { LoyaltyEntryType, Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { MembershipPolicyService } from '../policy/membership-policy.service';
import {
  isPrismaUniqueConflict,
  lockMemberProfile,
  lowerMembershipTier,
  membershipInactivityCutoff,
  tierCode,
  tierNames,
} from '../shared/membership.rules';

const batchSize = 100;
const dailyIntervalMs = 24 * 60 * 60 * 1000;

const inactivityProfileInclude = {
  tier: true,
  accumulatedTier: true,
  loyaltyEntries: {
    where: { type: LoyaltyEntryType.EARN },
    orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
    take: 1,
  },
} satisfies Prisma.MemberProfileInclude;

type InactivityProfile = Prisma.MemberProfileGetPayload<{
  include: typeof inactivityProfileInclude;
}>;

@Injectable()
export class MembershipInactivityService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(MembershipInactivityService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly policies: MembershipPolicyService,
  ) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return;
    void this.runDueDowngrades().catch((error: unknown) =>
      this.logger.error('Membership inactivity downgrade failed.', error),
    );
    this.timer = setInterval(() => {
      void this.runDueDowngrades().catch((error: unknown) =>
        this.logger.error('Membership inactivity downgrade failed.', error),
      );
    }, dailyIntervalMs);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async runDueDowngrades(now = new Date()): Promise<number> {
    const policy = await this.policies.getCurrent();
    if (!policy.inactivityDowngradeEnabled) return 0;
    const cutoff = membershipInactivityCutoff(
      now,
      policy.inactivityDowngradeMonths,
    );
    let changed = 0;
    let afterId = 0;
    let hasMore = true;
    while (hasMore) {
      const profiles = await this.prisma.memberProfile.findMany({
        where: {
          id: { gt: afterId },
          accumulatedTierId: { not: null },
          loyaltyEntries: {
            some: {
              type: LoyaltyEntryType.EARN,
              occurredAt: { lte: cutoff },
            },
          },
        },
        include: inactivityProfileInclude,
        orderBy: { id: 'asc' },
        take: batchSize,
      });
      if (profiles.length === 0) break;
      const results = await Promise.all(
        profiles.map((profile) =>
          this.downgradeProfile(profile.id, cutoff, now),
        ),
      );
      changed += results.filter(Boolean).length;
      afterId = profiles[profiles.length - 1].id;
      hasMore = profiles.length === batchSize;
    }
    return changed;
  }

  private async downgradeProfile(
    profileId: number,
    cutoff: Date,
    now: Date,
  ): Promise<boolean> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await lockMemberProfile(tx, profileId);
          const profile = await tx.memberProfile.findUniqueOrThrow({
            where: { id: profileId },
            include: inactivityProfileInclude,
          });
          return this.applyDowngrade(tx, profile, cutoff, now);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      if (isPrismaUniqueConflict(error)) return false;
      throw error;
    }
  }

  private async applyDowngrade(
    tx: Prisma.TransactionClient,
    profile: InactivityProfile,
    cutoff: Date,
    now: Date,
  ): Promise<boolean> {
    const lastRevenue = profile.loyaltyEntries[0];
    if (!lastRevenue || lastRevenue.occurredAt.getTime() > cutoff.getTime()) {
      return false;
    }
    const policy = await this.policies.getCurrent(tx);
    const tierOrder = ["UNRANKED", ...policy.tiers.map((tier) => tier.tier)];
    const originalTier = tierCode(profile.accumulatedTier?.name);
    const effectiveTier = tierCode(profile.tier?.name);
    const downgradedTier = lowerMembershipTier(originalTier, tierOrder);
    if (
      !downgradedTier ||
      tierOrder.indexOf(effectiveTier) <=
        tierOrder.indexOf(downgradedTier)
    ) {
      return false;
    }
    const sourceEventKey = `INACTIVITY:${lastRevenue.id}`;
    const previous = await tx.loyaltyEntry.findUnique({
      where: {
        sourceSystem_sourceEventKey: {
          sourceSystem: 'M09',
          sourceEventKey,
        },
      },
    });
    if (previous) return false;
    const tierId = await this.tierId(tx, downgradedTier);
    const changed = await tx.memberProfile.updateMany({
      where: {
        id: profile.id,
        version: profile.version,
        tierId: profile.tierId,
      },
      data: { tierId, version: { increment: 1 } },
    });
    if (changed.count !== 1) return false;

    const entry = await tx.loyaltyEntry.create({
      data: {
        memberProfileId: profile.id,
        userId: profile.userId,
        sourceSystem: 'M09',
        sourceEventKey,
        sourceChannel: 'SYSTEM',
        occurredAt: now,
        type: LoyaltyEntryType.ADJUST,
        spentDelta: 0,
        pointsDelta: 0,
        balanceSpent: profile.totalSpent,
        balancePoints: profile.points,
        tierBefore: effectiveTier,
        tierAfter: downgradedTier,
      },
    });
    await tx.auditLog.create({
      data: {
        action: 'MEMBERSHIP_INACTIVITY_DOWNGRADE',
        entityType: 'LOYALTY_ENTRY',
        entityId: String(entry.id),
        before: {
          tier: effectiveTier,
          originalTier,
          lastRevenueAt: lastRevenue.occurredAt.toISOString(),
        },
        after: {
          tier: downgradedTier,
          inactivityMonths: 6,
          evaluatedAt: now.toISOString(),
        },
      },
    });
    return true;
  }

  private async tierId(
    tx: Prisma.TransactionClient,
    tier: Exclude<ReturnType<typeof lowerMembershipTier>, undefined>,
  ): Promise<number | null> {
    if (tier === 'UNRANKED') return null;
    const row = await tx.membershipTier.findFirst({
      where: { name: { in: tierNames[tier] ?? [tier] } },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    if (!row) throw new Error(`Missing membership tier ${tier}.`);
    return row.id;
  }
}
