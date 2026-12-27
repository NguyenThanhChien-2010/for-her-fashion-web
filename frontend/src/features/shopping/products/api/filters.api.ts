import { httpClient } from "@/shared/api/httpClient";
import type { Filters } from "../types/filters.types";

export async function fetchFilters(categoryId?: string) {
  return (await httpClient.get<{data: Filters}>("/products/filters", { params: { categoryId } })).data.data;
}
