import { httpClient } from "@/shared/api/httpClient";

export interface SizeChartInput {
  name: string;
  scopeType: "PRODUCT" | "GROUP";
  scopeId?: string | null;
  unit: "cm";
  instructions: string;
  rows: { sizeCode: string; measurements: Record<string, number> }[];
}
export interface SizeChart extends SizeChartInput {
  id: string;
  version: number;
  sharedScope?: boolean;
}
export async function listSizeCharts(): Promise<SizeChart[]> {
  const items: SizeChart[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<{
      data: { items: SizeChart[]; pagination: { total: number } };
    }>("/admin/size-charts", { params: { page, limit: 100 } });
    const data = response.data.data;
    items.push(...data.items);
    if (!data.items.length || items.length >= data.pagination.total)
      return items;
  }
}
export async function getSizeChart(id: string): Promise<SizeChart> {
  return (
    await httpClient.get<{ data: SizeChart }>(
      `/admin/size-charts/${encodeURIComponent(id)}`,
    )
  ).data.data;
}
export async function saveSizeChart(
  input: SizeChartInput,
  chart?: SizeChart,
): Promise<SizeChart> {
  if (chart)
    return (
      await httpClient.patch<{ data: SizeChart }>(
        `/admin/size-charts/${chart.id}`,
        { ...input, version: chart.version },
      )
    ).data.data;
  return (
    await httpClient.post<{ data: SizeChart }>("/admin/size-charts", input, {
      headers: { "Idempotency-Key": crypto.randomUUID() },
    })
  ).data.data;
}

export async function deleteSizeChart(chart: SizeChart): Promise<void> {
  await httpClient.delete(`/admin/size-charts/${encodeURIComponent(chart.id)}`, {
    headers: { "If-Match": `"${chart.version}"` },
  });
}
