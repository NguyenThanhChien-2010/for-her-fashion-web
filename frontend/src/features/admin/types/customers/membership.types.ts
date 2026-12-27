export interface MembershipHistoryEntry {
  id: string;
  type: string;
  occurredAt: string;
  orderedAt: string | null;
  orderCode: string | null;
  products: { id: string; name: string; colorName: string; sizeCode: string; quantity: number; amount: number }[];
  productAmount: number | null;
  spentDelta: number;
  balanceSpent: number;
  tierName: string | null;
}

export type MemberTier = string;
export interface TierRule { displayName?: string; tier: MemberTier; threshold: number; regularDiscountPercent: number; birthdayDiscountPercent: number }
export interface MembershipPolicy { version: number; tiers: TierRule[]; inactivityDowngradeEnabled: boolean; inactivityDowngradeMonths: number }
export interface LoyaltyRow { id: string; accountId: string; customerName: string; email: string; tier: MemberTier | "UNRANKED"; syncStatus: string; spentDelta: number; balanceSpent: number; occurredAt: string; type: string }
