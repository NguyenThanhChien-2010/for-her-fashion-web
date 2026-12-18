import { httpClient } from "@/shared/api/httpClient";

export interface PriceSheet {
  url: string | null;
  version: number;
}

export const defaultPriceSheet = "/assets/bang-gia-dat-may.png";
export const priceSheetQuery = {
  queryKey: ["tailoring-price-sheet"] as const,
  queryFn: async () => {
    const response = await httpClient.get<{ data: PriceSheet }>("/tailoring/price-sheet");
    return response.data.data;
  },
  staleTime: 0,
  retry: 1,
};

export async function publishPriceSheet(file: File, version: number) {
  const form = new FormData();
  form.append("file", file);
  form.append("version", String(version));
  const response = await httpClient.put<{ data: PriceSheet }>("/admin/tailoring/price-sheet", form);
  return response.data.data;
}
