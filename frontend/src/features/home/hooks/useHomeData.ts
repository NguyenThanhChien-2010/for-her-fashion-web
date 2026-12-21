import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { fetchHomeData } from "../api/home.api";

export function useHomeData() {
  return useQuery({
    queryKey: ["home", "product-carousels-v9-active-products"],
    queryFn: fetchHomeData,
    staleTime: 5 * 60 * 1000,
    retry: 1,
    retryDelay: (_, error) => {
      if (!isAxiosError(error) || error.response?.status !== 429) return 1000;
      const seconds = Number(error.response.headers["retry-after"]);
      return (seconds > 0 ? seconds + 1 : 61) * 1000;
    },
  });
}
