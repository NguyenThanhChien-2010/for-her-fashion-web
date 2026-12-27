import { httpClient } from "@/shared/api/httpClient";
import type { AdminAccount, AccountDetail, AccountFilters, InternalAccountInput, AccountOrder, MembershipEntry } from "../../types/customers/accounts.types";

export async function syncCustomer(account: AccountDetail) {
  await httpClient.post("/admin/accounts/" + encodeURIComponent(account.id) + "/kiot-sync", {
    version: account.profileVersion,
  });
}
export async function fetchAccounts(params: AccountFilters) {
  const response = await httpClient.get<{ data: { items: AdminAccount[]; pagination: { page: number; limit: number; total: number } } }>("/admin/accounts", { params });
  return response.data.data;
}
export async function fetchAccount(id: string): Promise<AccountDetail> {
  return (await httpClient.get<{ data: AccountDetail }>(`/admin/accounts/${encodeURIComponent(id)}`)).data.data;
}
export async function createInternalAccount(input: InternalAccountInput, idempotencyKey: string): Promise<AdminAccount> {
  return (await httpClient.post<{ data: AdminAccount }>("/admin/accounts", input, { headers: { "Idempotency-Key": idempotencyKey } })).data.data;
}
export async function updateAccountStatus(account: AdminAccount, status: "ACTIVE" | "LOCKED", reason: string) {
  return (await httpClient.patch<{ data: AdminAccount }>(`/admin/accounts/${account.id}/status`, { status, reason, version: account.version })).data.data;
}
export async function updateAccountRole(account: AdminAccount, role: "STAFF" | "ADMIN", reason: string) {
  return (await httpClient.patch<{ data: AdminAccount }>(`/admin/accounts/${account.id}/role`, { role, reason, version: account.version })).data.data;
}
export async function resendAccountInvitation(id: string) {
  return (await httpClient.post<{ data: { message: string } }>(`/admin/accounts/${id}/invitations/resend`)).data.data;
}
export async function fetchAccountOrders(id: string, page: number) {
  return (await httpClient.get<{ data: { items: AccountOrder[]; pagination: { total: number } } }>(`/admin/accounts/${encodeURIComponent(id)}/orders`, { params: { page, limit: 10 } })).data.data;
}
export async function fetchAccountMembership(id: string, page: number) {
  return (await httpClient.get<{ data: { items: MembershipEntry[]; pagination: { total: number } } }>(`/admin/memberships/${encodeURIComponent(id)}/history`, { params: { page, limit: 10 } })).data.data;
}
