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
