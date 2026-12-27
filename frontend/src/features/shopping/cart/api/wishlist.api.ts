import { httpClient } from "@/shared/api/httpClient";
import type { ApiEnvelope, PaginatedResponse } from "@/features/home/types/home.types";
import type { Favorite } from "../types/wishlist.types";

const path = "/me/wishlist";
export async function listFavorites() {
  const result: Favorite[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<ApiEnvelope<PaginatedResponse<Favorite>>>(path, { params: { page, limit: 100 } });
    const { items, pagination } = response.data.data;
    result.push(...items);
    if (!items.length || result.length >= pagination.total) return result;
  }
}

export async function setFavorite(productId: string, favorite: boolean) {
  const url = path + "/" + productId;
  if (favorite) await httpClient.put(url);
  else await httpClient.delete(url);
}
