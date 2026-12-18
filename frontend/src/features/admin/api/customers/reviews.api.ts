import { httpClient } from "@/shared/api/httpClient";
export type ReviewStatus = "PENDING" | "APPROVED" | "HIDDEN";
export interface AdminReview {
  id: string;
  customerId: string;
  customerName: string;
  productId: string;
  productName: string;
  orderId: string;
  orderCode: string;
  orderStatus: string;
  sku: string;
  colorName: string;
  sizeCode: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  createdAt: string;
  moderationReason: string | null;
  version: number;
  images: { fileId: string; url: string; mimeType: string }[];
}
export interface ReviewFilters {
  page: number;
  limit: number;
  q?: string;
  status?: ReviewStatus;
  rating?: string;
}
export async function fetchAdminReviews(params: ReviewFilters) {
  return (
    await httpClient.get<{
      data: { items: AdminReview[]; pagination: { total: number } };
    }>("/admin/reviews", { params })
  ).data.data;
}
export async function fetchAdminReview(id: string) {
  return (
    await httpClient.get<{ data: AdminReview }>(
      `/admin/reviews/${encodeURIComponent(id)}`,
    )
  ).data.data;
}
export async function moderateReview(
  review: AdminReview,
  action: "APPROVE" | "HIDE",
  reason: string,
  key: string,
) {
  return (
    await httpClient.post<{ data: AdminReview }>(
      `/admin/reviews/${review.id}/moderation`,
      { version: review.version, action, reason },
      { headers: { "Idempotency-Key": key } },
    )
  ).data.data;
}
export async function deleteReview(review: AdminReview, reason: string) {
  await httpClient.delete(`/admin/reviews/${review.id}`, {
    data: { version: review.version, reason },
  });
}
