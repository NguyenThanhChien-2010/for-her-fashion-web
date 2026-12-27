import { httpClient } from "@/shared/api/httpClient";
import type { Pagination } from "../../types/sales/orders.types";
import type { PaymentRow } from "../../types/sales/payments.types";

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
export async function listPayments(
  params: Record<string, string | number>,
  signal: AbortSignal,
) {
  const response = await httpClient.get<{
    data: { items: PaymentRow[]; pagination: Pagination };
  }>("/admin/payments", { params, signal });
  return response.data.data;
}
