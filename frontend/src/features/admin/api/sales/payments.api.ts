import { httpClient } from "@/shared/api/httpClient";
import type { Pagination, OrderSummary } from "./orders.api";

export const sources = {
  ORDER: "Đơn hàng trực tuyến",
  TAILORING: "Đặt may",
  COD: "Thu hộ COD",
};
export const states = {
  PENDING: "Chờ thanh toán",
  SUCCEEDED: "Thành công",
  FAILED: "Thất bại",
  EXPIRED: "Hết hạn",
  UNKNOWN: "Chưa xác định",
};
export const methods = {
  MOMO: "MoMo",
  VNPAY: "VNPay",
  VNPAY_MOCK: "VNPay giả lập",
  COD: "COD",
};

export type PaymentSource = keyof typeof sources;
export interface PaymentRow {
  id: number;
  targetId: number;
  code: string;
  customer: string;
  createdAt: string;
  amount: number;
  method: keyof typeof methods;
  status: keyof typeof states | OrderSummary["paymentStatus"];
  orderStatus?: OrderSummary["status"];
  reference?: string | null;
  transaction?: string | null;
  verifiedAt?: string | null;
  refundedAmount?: number;
}
export async function listPayments(
  params: Record<string, string | number>,
  signal: AbortSignal,
) {
  const response = await httpClient.get<{
    data: { items: PaymentRow[]; pagination: Pagination };
  }>("/admin/payments", { params, signal });
  return response.data.data;
}
