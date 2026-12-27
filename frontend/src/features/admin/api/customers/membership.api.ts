import { httpClient } from "@/shared/api/httpClient";
import type { MembershipHistoryEntry, TierRule, MembershipPolicy, LoyaltyRow } from "../../types/customers/membership.types";

export async function fetchAccountMembershipHistory(accountId: string, page: number) {
  const response = await httpClient.get<{
    data: { items: MembershipHistoryEntry[]; pagination: { total: number } };
  }>(`/admin/memberships/${encodeURIComponent(accountId)}/history/details`, { params: { page, limit: 10 } });
  return response.data.data;
}
export async function fetchMembershipPolicy() { return (await httpClient.get<{ data: MembershipPolicy }>("/admin/membership-policy")).data.data; }
export async function saveMembershipPolicy(version: number, tiers: TierRule[], reason: string) { return (await httpClient.put<{ data: MembershipPolicy }>("/admin/membership-policy", { version, tiers, reason })).data.data; }
export async function fetchMembershipHistory(page: number, q: string) { return (await httpClient.get<{ data: { items: LoyaltyRow[]; pagination: { total: number } } }>("/admin/memberships/history", { params: { page, limit: 10, q: q || undefined } })).data.data; }
