import { httpClient } from "@/shared/api/httpClient";

export const orderStatuses = {
  AWAITING_PAYMENT: "Chờ thanh toán",
  AWAITING_CONFIRMATION: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  PREPARING: "Đang chuẩn bị",
  SHIPPING: "Đang giao hàng",
  DELIVERED: "Đã giao hàng",
  CANCELLED: "Đã hủy",
  DELIVERY_UNSUCCESSFUL: "Giao không thành công",
};
export const paymentMethods = { COD: "COD", MOMO: "MoMo", VNPAY: "VNPay" };
export const paymentStates = {
  PAID: "Đã thanh toán",
  UNPAID: "Chưa thanh toán",
  NEEDS_RECONCILIATION: "Chờ đối chiếu",
};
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

export interface OrderSummary {
  id: string;
  code: string;
  customerId: string;
  customerName: string;
  createdAt: string;
  status: keyof typeof orderStatuses;
  totalAmount: number;
  paymentMethod: keyof typeof paymentMethods;
  paymentStatus: keyof typeof paymentStates;
  syncStatus: keyof typeof syncStates;
  kiotOrderCode: string | null;
}
export interface OrderDetail extends OrderSummary {
  deliveryStatus: keyof typeof deliveryStates;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  note: string | null;
  paymentExpiresAt: string | null;
  address: { recipientName: string; phone: string; addressLine: string };
  items: {
    id: string;
    sku: string;
    productName: string;
    colorName: string;
    sizeCode: string;
    image: { url: string };
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    netAmount: number;
  }[];
}
interface OrderEvent {
  id: string;
  status: OrderSummary["status"];
  source: "KIOTVIET" | "WEBSITE";
  occurredAt: string;
}
export interface Pagination {
  page: number;
  limit: number;
  total: number;
}
interface Page<T> {
  items: T[];
  pagination: Pagination;
}

export interface OrderFilters {
  q: string;
  status: OrderSummary["status"] | "";
  paymentMethod: OrderSummary["paymentMethod"] | "";
  syncStatus: OrderSummary["syncStatus"] | "";
  createdFrom: string;
  createdTo: string;
  sort: "NEWEST" | "OLDEST";
}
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
