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
