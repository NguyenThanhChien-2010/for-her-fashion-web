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
export interface AccountFilters {
  q?: string; role?: AccountRole; status?: AccountStatus; createdFrom?: string; createdTo?: string; page: number; limit: number;
}
export interface InternalAccountInput { fullName: string; email: string; phone: string; role: "STAFF" | "ADMIN" }
export interface AccountOrder {
  id: string; code: string; createdAt: string; totalAmount: number; status: string; paymentMethod: string; paymentStatus: string;
  address: { recipientName: string; phone: string; addressLine: string };
  items: { id: string; productName: string; colorName: string; sizeCode: string; sku: string; quantity: number; netAmount: number; image: { url: string } }[];
}
export interface MembershipEntry { id: string; type: string; occurredAt: string; amount: number; sourceInvoiceCode?: string }
