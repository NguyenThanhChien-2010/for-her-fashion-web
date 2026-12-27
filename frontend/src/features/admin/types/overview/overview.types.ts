import type { OrderSummary } from "../sales/orders.types";
import type { loadReport } from "../../api/overview/overview.api";

export type Range = { from: string; to: string };
export type Summary = {
  netRevenue: number;
  deliveredQuantity: number;
  returnedQuantity: number;
  dataStatus: string;
};
export type Activity = {
  newCustomers: number;
  orders: { status: OrderSummary["status"]; count: number }[];
};
export type Day = {
  period: string;
  deliveredRevenue: number;
  returnedRevenue: number;
  netRevenue: number;
};
export type Product = { productId: string; name: string; netQuantity: number };

export type Report = Awaited<ReturnType<typeof loadReport>>;
