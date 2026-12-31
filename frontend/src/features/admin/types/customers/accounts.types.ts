import type { OrderDetail } from "../sales/orders.types";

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
export interface AccountOrder extends Pick<OrderDetail,
  "id" | "code" | "createdAt" | "status" | "kiotOrderCode" | "syncStatus" | "address" | "items" |
  "subtotal" | "shippingFee" | "discountAmount" | "totalAmount"
> {
  paymentMethod: string;
  paymentStatus: string;
}
export interface MembershipEntry { id: string; type: string; occurredAt: string; amount: number; sourceInvoiceCode?: string }
