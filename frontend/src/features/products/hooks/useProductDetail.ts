import { useQuery } from "@tanstack/react-query";
import { fetchProductBySlug } from "../api/products.api";

export function useProductDetail(slug: string) {
  return useQuery({
    queryKey: ["product-detail", "in-stock-v1", slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: Boolean(slug),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
