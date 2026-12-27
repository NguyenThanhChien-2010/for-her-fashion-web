import type { OrderSummary } from "./orders.types";
import type { sources, states, methods } from "../../api/sales/payments.api";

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
