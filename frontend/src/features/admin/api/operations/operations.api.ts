import { httpClient } from "@/shared/api/httpClient";
import { period } from "../overview/overview.api";
import type { Range, Breakdown, Product, PreviousSummary, BusinessReport } from "../../types/operations/operations.types";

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
