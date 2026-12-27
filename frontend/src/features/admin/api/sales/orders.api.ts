import { httpClient } from "@/shared/api/httpClient";
import { orderStatuses, paymentMethods, paymentStates } from "@/shared/lib/orderLabels";
import type { OrderSummary, OrderDetail, OrderEvent, Page, OrderFilters } from "../../types/sales/orders.types";

export { orderStatuses, paymentMethods, paymentStates };
export const syncStates = {
  PENDING: "Chờ đồng bộ",
  CONFIRMED: "Đã đồng bộ",
  NEEDS_RECONCILIATION: "Cần đối chiếu",
};
export const deliveryStates = {
  NOT_SHIPPED: "Chưa giao vận",
  IN_TRANSIT: "Đang vận chuyển",
  FAILED: "Giao thất bại",
  RETURNING: "Đang hoàn hàng",
  DELIVERED: "Đã giao hàng",
  RETURNED: "Đã hoàn hàng",
};
const base = "/admin/orders";
async function read<T>(
  url: string,
  signal: AbortSignal,
  params?: Record<string, unknown>,
) {
  const response = await httpClient.get<{ data: T }>(url, { params, signal });
  return response.data.data;
}
export function listOrders(
  filters: OrderFilters,
  page: number,
  signal: AbortSignal,
) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );
  return read<Page<OrderSummary>>(base, signal, { ...params, page, limit: 10 });
}
export function fetchOrder(id: string, signal: AbortSignal) {
  return read<OrderDetail>(base + "/" + encodeURIComponent(id), signal);
}
export function fetchOrderHistory(
  id: string,
  page: number,
  signal: AbortSignal,
) {
  return read<Page<OrderEvent>>(
    base + "/" + encodeURIComponent(id) + "/history",
    signal,
    { page, limit: 10 },
  );
}
