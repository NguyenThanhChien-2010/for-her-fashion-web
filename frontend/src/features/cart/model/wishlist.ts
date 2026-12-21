import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/shared/api/httpClient";
import type { ApiEnvelope, PaginatedResponse, HomeProduct } from "@/features/home/model/home.types";
import { useCustomerId } from "./customer";

interface Favorite extends Omit<HomeProduct, "id" | "name" | "baseCode" | "categoryId" | "isWishlisted" | "variants"> {
  productId: string;
  productName: string;
}

const path = "/me/wishlist";
async function listFavorites() {
  const result: Favorite[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<ApiEnvelope<PaginatedResponse<Favorite>>>(path, { params: { page, limit: 100 } });
    const { items, pagination } = response.data.data;
    result.push(...items);
    if (!items.length || result.length >= pagination.total) return result;
  }
}

export function useWishlist() {
  const id = useCustomerId();
  const client = useQueryClient();
  const queryKey = ["wishlist", id];
  const query = useQuery({ queryKey, enabled: !!id, queryFn: listFavorites, staleTime: 30000, retry: false, refetchOnWindowFocus: "always" });
  const mutation = useMutation({
    mutationFn: async (productId: string) => {
      const url = path + "/" + productId;
      if (query.data?.some(item => item.productId === productId)) await httpClient.delete(url);
      else await httpClient.put(url);
    },
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  return { query, mutation };
}
