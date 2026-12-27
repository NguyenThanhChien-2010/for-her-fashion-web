import type { CustomerOrder } from "@/features/customer-account/types/customer-account.types";
import { postOnce } from "@/features/shopping/cart/api/customer.api";
import { httpClient } from "@/shared/api/httpClient";
import type { ApiEnvelope } from "@/features/home/types/home.types";
import type { Promotion, Context, Quote, Order } from "../types/checkout.types";

export function placeOrder(quote: Quote) {
  return postOnce<Order>("/orders", {
    quoteId: quote.id, confirmedTotalAmount: quote.totalAmount, confirmed: true,
  }, "storefront-quote-" + quote.id);
}

export function restartCheckout(id: string) {
  return postOnce<Context & { source: "BUY_NOW" | "CART" }>(
    "/me/orders/" + encodeURIComponent(id) + "/restart-checkout", {}, "restart-checkout-" + id,
  );
}

export async function readOrder(id: string) {
  return (await httpClient.get<ApiEnvelope<Order & CustomerOrder & { promotionType: Promotion }>>("/me/orders/" + encodeURIComponent(id))).data.data;
}
