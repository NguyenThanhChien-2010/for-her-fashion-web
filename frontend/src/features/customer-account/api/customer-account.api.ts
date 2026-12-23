import { httpClient } from "@/shared/api/httpClient";

export interface AccountDetail {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: "CUSTOMER" | "STAFF" | "ADMIN";
  status: "PENDING_VERIFICATION" | "ACTIVE" | "LOCKED";
  emailVerified?: boolean;
  dateOfBirth: string | null;
  version: number;
}

export interface UserAddress {
  id: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  isDefault: boolean;
}

export interface Membership {
  tier: string;
  milestones?: { tier: string; displayName?: string; threshold: number }[];
  unrankedBirthdayThreshold?: number;
  accumulatedRevenue: number | null;
  regularDiscountPercent: number;
  birthdayDiscountPercent: number;
  syncStatus: "CONFIRMED" | "PENDING" | "NEEDS_VERIFICATION";
  birthdayUseStatus?: "NOT_USED" | "RESERVED" | "USED" | "PENDING_VERIFICATION";
  lastQualifiedTransactionAt?: string | null;
}

export interface MembershipHistoryEntry {
  id: string;
  sourceInvoiceCode?: string;
  sourceChannel?: "ONLINE" | "OFFLINE";
  type: "ACCRUAL" | "RETURN_ADJUSTMENT" | "TIER_CHANGE" | "BIRTHDAY_USAGE";
  amount?: number;
  occurredAt: string;
}

export interface OrderItem {
  unitPrice: number;
  id: string;
  netAmount: number;
  variantId: string;
  sku: string;
  productName: string;
  colorName: string;
  sizeCode: string;
  image: { fileId: string; url: string };
  quantity: number;
}

export interface CustomerOrder {
  subtotal: number;
  discountAmount: number;
  id: string;
  code: string;
  createdAt: string;
  status: string;
  deliveryStatus: string;
  totalAmount: number;
  shippingFee: number;
  paymentMethod: string;
  paymentStatus: string;
  address: { recipientName: string; phone: string; addressLine: string };
  items: OrderItem[];
}

export interface PublicReview {
  id: string;
  productId: string;
  rating: number;
  comment: string;
  images: { fileId: string; url: string; mimeType: string }[];
}

export interface ReviewStats {
  averageRating: number;
  total: number;
  byRating: Record<"1" | "2" | "3" | "4" | "5", number>;
}

export interface ReviewSubmission {
  id: string;
  status: "PENDING" | "APPROVED" | "HIDDEN";
  rating: number;
  comment: string;
  productName: string;
}

interface Envelope<T> {
  data: T;
}

interface Paginated<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number };
}

export async function fetchMyAccount(): Promise<AccountDetail> {
  return (await httpClient.get<Envelope<AccountDetail>>("/me")).data.data;
}

export async function fetchMyAddresses(): Promise<UserAddress[]> {
  return (await httpClient.get<Envelope<UserAddress[]>>("/me/addresses")).data.data;
}

export async function fetchMyMembership(): Promise<Membership> {
  return (await httpClient.get<Envelope<Membership>>("/me/membership")).data.data;
}

export async function fetchMyMembershipHistory(page: number): Promise<Paginated<MembershipHistoryEntry>> {
  return (
    await httpClient.get<Envelope<Paginated<MembershipHistoryEntry>>>("/me/membership/history", { params: { page, limit: 10 } })
  ).data.data;
}

interface OrderHistoryEntry {
  id: string;
  status: string;
  occurredAt: string;
}

export async function fetchMyOrder(orderId: string) {
  const response = await httpClient.get<Envelope<CustomerOrder>>(`/me/orders/${encodeURIComponent(orderId)}`);
  return response.data.data;
}

export async function fetchMyOrderHistory(orderId: string, page: number) {
  const response = await httpClient.get<Envelope<Paginated<OrderHistoryEntry>>>(
    `/me/orders/${encodeURIComponent(orderId)}/history`,
    { params: { page, limit: 10 } },
  );
  return response.data.data;
}

export async function fetchMyOrders(page = 1, limit = 100): Promise<Paginated<CustomerOrder>> {
  return (
    await httpClient.get<Envelope<Paginated<CustomerOrder>>>("/me/orders", {
      params: { page, limit },
    })
  ).data.data;
}

export async function fetchProductReviews(productId: string, page: number): Promise<Paginated<PublicReview>> {
  return (
    await httpClient.get<Envelope<Paginated<PublicReview>>>(
      `/products/${encodeURIComponent(productId)}/reviews`,
      { params: { page, limit: 10 } },
    )
  ).data.data;
}

export async function fetchProductReviewStats(productId: string): Promise<ReviewStats> {
  return (
    await httpClient.get<Envelope<ReviewStats>>(
      `/products/${encodeURIComponent(productId)}/review-statistics`,
    )
  ).data.data;
}

export async function submitProductReview(input: {
  orderItemId: string;
  rating: number;
  comment: string;
  imageFileIds: string[];
}): Promise<ReviewSubmission> {
  return (
    await httpClient.post<Envelope<ReviewSubmission>>(
      "/me/reviews",
      input,
      { headers: { "Idempotency-Key": window.crypto.randomUUID() } },
    )
  ).data.data;
}

export type AddressChange =
  | { action: "save"; id?: string; input: Omit<UserAddress, "id"> }
  | { action: "delete" | "default"; id: string };

export async function changeAddress(change: AddressChange) {
  const path = "/me/addresses";
  const item = path + "/" + change.id;
  const response = await httpClient.request<Envelope<UserAddress[]>>(
    change.action === "save"
      ? { method: change.id ? "PUT" : "POST", url: change.id ? item : path, data: change.input }
      : { method: change.action === "delete" ? "DELETE" : "PATCH", url: change.action === "delete" ? item : item + "/default" },
  );
  return response.data.data;
}

export async function uploadReviewImage(file: File) {
  const body = new FormData();
  body.append("purpose", "REVIEW");
  body.append("file", file);
  const response = await httpClient.post<Envelope<{ id: string }>>("/uploads", body);
  return response.data.data.id;
}
