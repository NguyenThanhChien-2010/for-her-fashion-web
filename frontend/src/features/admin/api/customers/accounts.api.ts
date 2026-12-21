import { httpClient } from "@/shared/api/httpClient";
export type AccountRole = "CUSTOMER" | "STAFF" | "ADMIN";
export type AccountStatus = "ACTIVE" | "LOCKED" | "PENDING_VERIFICATION";
export interface AdminAccount {
  kiotSynced?: boolean; kiotSyncPending?: boolean;
  id: string; fullName: string; email: string; phone?: string | null;
  role: AccountRole; status: AccountStatus; emailVerified: boolean; version: number;
}
export interface AccountDetail extends AdminAccount {
  dateOfBirth: string | null;
  profileVersion?: number;
  customerSyncStatus?: "QUEUED" | "CONFIRMED" | "PENDING" | "NEEDS_RECONCILIATION";
  customerSyncIssue?: string | null;
  birthDateVerified?: boolean;
}

export async function syncCustomer(account: AccountDetail) {
  await httpClient.post("/admin/accounts/" + encodeURIComponent(account.id) + "/kiot-sync", {
    version: account.profileVersion,
  });
}
export interface AccountFilters {
  q?: string; role?: AccountRole; status?: AccountStatus; createdFrom?: string; createdTo?: string; page: number; limit: number;
}
export interface InternalAccountInput { fullName: string; email: string; phone: string; role: "STAFF" | "ADMIN" }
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
export interface AccountOrder {
  id: string; code: string; createdAt: string; totalAmount: number; status: string; paymentMethod: string; paymentStatus: string;
  address: { recipientName: string; phone: string; addressLine: string };
  items: { id: string; productName: string; colorName: string; sizeCode: string; sku: string; quantity: number; netAmount: number; image: { url: string } }[];
}
export interface MembershipEntry { id: string; type: string; occurredAt: string; amount: number; sourceInvoiceCode?: string }
export async function fetchAccountOrders(id: string, page: number) {
  return (await httpClient.get<{ data: { items: AccountOrder[]; pagination: { total: number } } }>(`/admin/accounts/${encodeURIComponent(id)}/orders`, { params: { page, limit: 10 } })).data.data;
}
export async function fetchAccountMembership(id: string, page: number) {
  return (await httpClient.get<{ data: { items: MembershipEntry[]; pagination: { total: number } } }>(`/admin/memberships/${encodeURIComponent(id)}/history`, { params: { page, limit: 10 } })).data.data;
}
