import type { Day } from "../overview/overview.types";

export type Range = { from: string; to: string; groupBy: "DAY" | "MONTH" };
export type Breakdown = Range & {
  generatedAt: string;
  dataStatus: "CONFIRMED" | "PENDING_RECONCILIATION";
  items: (Day & {
    deliveredOrderCount: number;
    periodStart: string;
    periodEnd: string;
  })[];
};
export type Product = {
  productId: string;
  name: string;
  rank: number;
  deliveredQuantity: number;
  returnedQuantity: number;
  netQuantity: number;
};
export type PreviousSummary = Omit<Day, "period"> & {
  deliveredOrderCount: number;
  dataStatus: Breakdown["dataStatus"];
};
export type BusinessReport = Breakdown & {
  products: Product[];
  previous: PreviousSummary | null;
};
