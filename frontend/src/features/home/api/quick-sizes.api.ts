import { httpClient } from "@/shared/api/httpClient";
import type { HomeProduct } from "../types/home.types";

export async function fetchQuickSizes(productId: string) {
  return (await httpClient.get<{data: HomeProduct}>("/products/" + productId)).data.data;
}
