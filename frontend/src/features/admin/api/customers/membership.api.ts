import { httpClient } from "@/shared/api/httpClient";

interface MembershipHistoryEntry {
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

export async function fetchAccountMembershipHistory(accountId: string, page: number) {
  const response = await httpClient.get<{
    data: { items: MembershipHistoryEntry[]; pagination: { total: number } };
  }>(`/admin/memberships/${encodeURIComponent(accountId)}/history/details`, { params: { page, limit: 10 } });
  return response.data.data;
}

export type MemberTier = string;
export interface TierRule { displayName?: string; tier: MemberTier; threshold: number; regularDiscountPercent: number; birthdayDiscountPercent: number }
export interface MembershipPolicy { version: number; tiers: TierRule[]; inactivityDowngradeEnabled: boolean; inactivityDowngradeMonths: number }
export interface LoyaltyRow { id: string; accountId: string; customerName: string; email: string; tier: MemberTier | "UNRANKED"; syncStatus: string; spentDelta: number; balanceSpent: number; occurredAt: string; type: string }
export async function fetchMembershipPolicy() { return (await httpClient.get<{ data: MembershipPolicy }>("/admin/membership-policy")).data.data; }
export async function saveMembershipPolicy(version: number, tiers: TierRule[], reason: string) { return (await httpClient.put<{ data: MembershipPolicy }>("/admin/membership-policy", { version, tiers, reason })).data.data; }
export async function fetchMembershipHistory(page: number, q: string) { return (await httpClient.get<{ data: { items: LoyaltyRow[]; pagination: { total: number } } }>("/admin/memberships/history", { params: { page, limit: 10, q: q || undefined } })).data.data; }
