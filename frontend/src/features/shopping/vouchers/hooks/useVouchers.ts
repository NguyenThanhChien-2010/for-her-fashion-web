import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchVouchers } from "../api/vouchers.api";

export function useVouchers(placement: "wallet" | "checkout") {
  const [copied, setCopied] = useState("");
  const [copyFailed, setCopyFailed] = useState(false);
  const query = useQuery({
    queryKey: ["customer-vouchers", placement],
    queryFn: async ({ signal }) => {
      const offers = await fetchVouchers(placement, signal);
      const now = Date.now();
      return offers.filter(offer => Date.parse(offer.endsAt) > now);
    },
    refetchOnMount: "always",
    refetchInterval: 30_000,
    gcTime: 0,
    retry: false,
  });
  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setCopyFailed(false);
    } catch {
      setCopied("");
      setCopyFailed(true);
    }
  }
  return { query, copied, copyFailed, copy };
}
