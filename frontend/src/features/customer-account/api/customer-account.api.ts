import { httpClient } from "@/shared/api/httpClient";
import type { AccountDetail, UserAddress, Membership, MembershipHistoryEntry, CustomerOrder, PublicReview, ReviewStats, ReviewSubmission, OrderHistoryEntry, AddressChange } from "../types/customer-account.types";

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
