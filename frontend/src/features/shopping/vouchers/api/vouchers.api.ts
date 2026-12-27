import { httpClient } from "@/shared/api/httpClient";
import type { Offer } from "../types/vouchers.types";

export async function fetchVouchers(placement: "wallet" | "checkout", signal: AbortSignal) {
  const response = await httpClient.get<{ data: Offer[] }>(`/me/vouchers/${placement}`, { signal });
  return response.data.data;
}
