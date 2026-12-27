import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCustomerId } from "./useCustomerId";
import { listFavorites, setFavorite } from "../api/wishlist.api";

export function useWishlist() {
  const id = useCustomerId();
  const client = useQueryClient();
  const queryKey = ["wishlist", id];
  const query = useQuery({ queryKey, enabled: !!id, queryFn: listFavorites, staleTime: 30000, retry: false, refetchOnWindowFocus: "always" });
  const mutation = useMutation({
    mutationFn: (productId: string) => setFavorite(productId, !query.data?.some(item => item.productId === productId)),
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  return { query, mutation };
}
