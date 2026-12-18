import { useQuery } from "@tanstack/react-query";
import { fetchHomeData } from "../api/home.api";

export function useHomeData() {
  return useQuery({
    queryKey: ["home", "product-carousels-v9-active-products"],
    queryFn: fetchHomeData,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
