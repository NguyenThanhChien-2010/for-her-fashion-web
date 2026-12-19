import { DeliveryStatus, Prisma, SyncState } from '@prisma/client';

export const rankedTiers = ['LOYAL', 'VIP', 'SUPER_VIP'] as const;
export const membershipTiers = ['UNRANKED', ...rankedTiers] as const;
export const syncStatuses = [
  'CONFIRMED',
  'PENDING',
  'NEEDS_VERIFICATION',
] as const;
export const historyTypes = [
  'ACCRUAL',
  'RETURN_ADJUSTMENT',
  'TIER_CHANGE',
  'BIRTHDAY_USAGE',
] as const;

export type MembershipTierCode = string;
export type MembershipSyncStatus = (typeof syncStatuses)[number];
export type MembershipHistoryType = (typeof historyTypes)[number];

export const tierNames: Record<MembershipTierCode, string[]> = {
  UNRANKED: ['UNRANKED', 'Chưa có hạng'],
  LOYAL: ['LOYAL', 'Thân thiết', 'KH Thân thiết'],
  VIP: ['VIP', 'KH VIP'],
  SUPER_VIP: ['SUPER_VIP', 'SUPER VIP', 'KH Super VIP'],
};

export type MembershipTierRule = {
  displayName?: string;
  tier: string;
  threshold: number;
  regularDiscountPercent: number;
  birthdayDiscountPercent: number;
};

export const maxMembershipThreshold = 99_999_999_999_999;

export const defaultTierRules = [
  {
    tier: 'LOYAL',
    threshold: 10_000_000,
    regularDiscountPercent: 5,
    birthdayDiscountPercent: 10,
  },
  {
    tier: 'VIP',
    threshold: 20_000_000,
    regularDiscountPercent: 10,
    birthdayDiscountPercent: 15,
  },
  {
    tier: 'SUPER_VIP',
    threshold: 30_000_000,
    regularDiscountPercent: 15,
    birthdayDiscountPercent: 20,
  },
] as const satisfies readonly MembershipTierRule[];

export const initialPolicy = {
  version: 1,
  birthdayWindowDaysBefore: 15,
  birthdayWindowDaysAfter: 15,
  unrankedBirthdayThreshold: 3_000_000,
  unrankedBirthdayDiscountPercent: 10,
  inactivityDowngradeEnabled: true,
  inactivityDowngradeMonths: 6,
};

export type MembershipPolicyView = typeof initialPolicy & {
  tiers: MembershipTierRule[];
};

export function lowerMembershipTier(
  tier: MembershipTierCode,
  order: readonly string[] = membershipTiers,
): MembershipTierCode | undefined {
  const index = order.indexOf(tier);
  return index > 0 ? order[index - 1] : undefined;
}

export function membershipInactivityCutoff(now: Date, months = 6): Date {
  const source = new Date(now);
  if (
    !Number.isFinite(source.getTime()) ||
    !Number.isInteger(months) ||
    months < 1
  ) {
    throw new RangeError('Invalid membership inactivity window.');
  }
  const year = source.getUTCFullYear();
  const month = source.getUTCMonth() - months;
  const targetYear = year + Math.floor(month / 12);
  const targetMonth = ((month % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      Math.min(source.getUTCDate(), lastDay),
      source.getUTCHours(),
      source.getUTCMinutes(),
      source.getUTCSeconds(),
      source.getUTCMilliseconds(),
    ),
  );
}

type SourceIdentity = {
  verifiedPhone: string | null;
  sourceCustomerId: string | null;
  sourceSyncStatus: SyncState;
};

export const birthdayEventPrefix = 'BIRTHDAY:';

export function tierCode(name: string | null | undefined): MembershipTierCode {
  if (name && /^TIER_[A-Z0-9_]{1,64}$/.test(name)) return name;
  return (
    membershipTiers.find((tier) =>
      tierNames[tier].some(
        (alias) => alias.toUpperCase() === name?.toUpperCase(),
      ),
    ) ?? 'UNRANKED'
  );
}

export function membershipSyncStatus(
  profile: SourceIdentity | null,
): MembershipSyncStatus {
  if (!profile || profile.sourceSyncStatus === SyncState.PENDING)
    return 'PENDING';
  return profile.sourceSyncStatus === SyncState.CONFIRMED &&
    profile.verifiedPhone &&
    profile.sourceCustomerId
    ? 'CONFIRMED'
    : 'NEEDS_VERIFICATION';
}

export function discountRates(
  policy: MembershipPolicyView,
  tier: MembershipTierCode,
  spent: Prisma.Decimal,
) {
  const rule = policy.tiers.find((item) => item.tier === tier);
  return {
    regularDiscountPercent: rule?.regularDiscountPercent ?? 0,
    birthdayDiscountPercent:
      rule?.birthdayDiscountPercent ??
      (spent.gte(policy.unrankedBirthdayThreshold)
        ? policy.unrankedBirthdayDiscountPercent
        : 0),
  };
}

const dayMs = 86_400_000;
const vietnamOffsetMs = 7 * 3_600_000;

export function vietnamDateStart(value: string): Date {
  return new Date(`${value}T00:00:00.000+07:00`);
}

export function birthdayCycle(
  dateOfBirth: Date,
  now: Date,
  policy: MembershipPolicyView,
) {
  const localDay = Math.floor((now.getTime() + vietnamOffsetMs) / dayMs);
  const localYear = new Date(localDay * dayMs).getUTCFullYear();
  const month = dateOfBirth.getUTCMonth();
  const day = dateOfBirth.getUTCDate();
  for (const year of [localYear - 1, localYear, localYear + 1]) {
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const birthday = Date.UTC(year, month, Math.min(day, lastDay)) / dayMs;
    if (
      localDay >= birthday - policy.birthdayWindowDaysBefore &&
      localDay <= birthday + policy.birthdayWindowDaysAfter
    ) {
      return { year, inWindow: true };
    }
  }
  return { year: localYear, inWindow: false };
}

export function sourceChannel(value: string): 'ONLINE' | 'OFFLINE' | undefined {
  const channel = value.toUpperCase();
  if (channel === 'ONLINE' || channel === 'OFFLINE') return channel;
}

export function isPrismaUniqueConflict(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export function confirmedDelivery(order: {
  status: string;
  deliveryStatus: DeliveryStatus;
  deliveredAt: Date | null;
}) {
  return (
    order.status === 'DELIVERED' &&
    order.deliveryStatus === DeliveryStatus.DELIVERED &&
    !!order.deliveredAt
  );
}

export async function lockMemberProfile(
  tx: Prisma.TransactionClient,
  profileId: number,
) {
  const [profile] = await tx.$queryRaw<{ version: number }[]>`
    SELECT version FROM member_profiles WHERE id = ${profileId} FOR UPDATE
  `;
  return profile?.version;
}
