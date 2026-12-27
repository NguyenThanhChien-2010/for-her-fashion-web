import { useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchMyAddresses } from "@/features/customer-account/api/customer-account.api";
import { createContext } from "../api/checkout.api";
import type { RestoredCheckout } from "../types/restoredCheckout.types";

export function useCheckout(customer: string) {
  const state = useLocation().state as { restored?: RestoredCheckout } | null;
  const restored = state?.restored?.customer === customer ? state.restored : undefined;
  const [params] = useSearchParams();
  const variantId = params.get("variantId");
  const quantity = Number(params.get("quantity") ?? 1);
  const [key] = useState(() => crypto.randomUUID());
  const addresses = useQuery({
    queryKey: ["customer-account", customer, "addresses"],
    queryFn: fetchMyAddresses,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const session = useQuery({
    queryKey: ["checkout", customer, variantId, quantity, key],
    enabled: !restored,
    queryFn: () => createContext(variantId, quantity, key),
    staleTime: Infinity, retry: false,
  });
  const context = restored?.context ?? session.data;
  return { context, session, addresses, restored };
}
