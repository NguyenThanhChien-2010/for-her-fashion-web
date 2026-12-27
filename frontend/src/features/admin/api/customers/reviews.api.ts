import { httpClient } from "@/shared/api/httpClient";
import type { AdminReview, ReviewFilters } from "../../types/customers/reviews.types";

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
