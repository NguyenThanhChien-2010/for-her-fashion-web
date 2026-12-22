import { httpClient } from "@/shared/api/httpClient";
import { period, type Day } from "../overview/overview";

export type Range = { from: string; to: string; groupBy: "DAY" | "MONTH" };
type Breakdown = Range & {
  generatedAt: string;
  dataStatus: "CONFIRMED" | "PENDING_RECONCILIATION";
  items: (Day & {
    deliveredOrderCount: number;
    periodStart: string;
    periodEnd: string;
  })[];
};
type Product = {
  productId: string;
  name: string;
  rank: number;
  deliveredQuantity: number;
  returnedQuantity: number;
  netQuantity: number;
};
type PreviousSummary = Omit<Day, "period"> & {
  deliveredOrderCount: number;
  dataStatus: Breakdown["dataStatus"];
};
export type BusinessReport = Breakdown & {
  products: Product[];
  previous: PreviousSummary | null;
};

async function read<T>(
  url: string,
  params: Record<string, string | number>,
  signal: AbortSignal,
) {
  const response = await httpClient.get<{ data: T }>(url, { params, signal });
  return response.data.data;
}

export async function getBusinessReport(
  range: Range,
  signal: AbortSignal,
): Promise<BusinessReport> {
  const { from, to } = range;
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  const [breakdown, products, previous] = await Promise.all([
    read<Breakdown>("/admin/reports/revenue-breakdown", range, signal),
    read<{ items: Product[] }>(
      "/admin/reports/top-products",
      { from, to },
      signal,
    ),
    read<PreviousSummary>(
      "/admin/reports/summary",
      {
        ...period(to, days, days),
        groupBy: range.groupBy,
      },
      signal,
    ).catch(() => null),
  ]);
  return { ...breakdown, products: products.items, previous };
}
