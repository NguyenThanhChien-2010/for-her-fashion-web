import type { orderStatuses, paymentMethods, paymentStates } from "@/shared/lib/orderLabels";
import type { syncStates, deliveryStates } from "../../api/sales/orders.api";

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
export interface OrderEvent {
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
export interface Page<T> {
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
