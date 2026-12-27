import type { ApiEnvelope } from "@/features/home/types/home.types";
import { httpClient } from "@/shared/api/httpClient";
import { postOnce } from "./customer.api";
import type { Cart, Change } from "../types/cart.types";

const path = "/me/cart";

export async function fetchCart() {
  return (await httpClient.get<ApiEnvelope<Cart>>(path)).data.data;
}

export function addItem(item: { variantId: string; quantity: number }) {
  return postOnce<Cart>(path + "/items", item);
}

export async function changeCart(input: Change, version?: number) {
  if ("itemIds" in input) {
    return postOnce<Cart>(path + "/items/bulk-delete", { ...input, version, confirmed: true });
  }
  if ("quantity" in input) {
    const response = await httpClient.patch<ApiEnvelope<Cart>>(path + "/items/" + input.id, {
      quantity: input.quantity, version,
    });
    return response.data.data;
  }
  return (await httpClient.put<ApiEnvelope<Cart>>(path + "/selection", { ...input, version })).data.data;
}
