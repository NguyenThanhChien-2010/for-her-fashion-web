import { postOnce } from "@/features/shopping/cart/api/customer.api";
import { httpClient } from "@/shared/api/httpClient";
import type { ApiEnvelope } from "@/features/home/types/home.types";
import type { Benefits, Context, Quote } from "../types/checkout.types";

export async function getCheckoutBenefits(contextId: string) {
  const response = await httpClient.get<ApiEnvelope<Benefits>>(
    "/checkout/contexts/" + encodeURIComponent(contextId) + "/benefits",
  );
  return response.data.data;
}

export function createContext(variantId: string | null, quantity: number, key: string) {
  return variantId === null
    ? postOnce<Context>("/checkout/cart-contexts", {}, key)
    : postOnce<Context>("/checkout/buy-now-contexts", { variantId, quantity }, key);
}

export async function requestQuote(checkoutContextId: string, form: FormData) {
  const value = (key: string) => String(form.get(key) ?? "").trim();
  const response = await httpClient.post<ApiEnvelope<Quote>>("/checkout/quotes", {
    checkoutContextId,
    address: {
      recipientName: value("recipientName"), phone: value("recipientPhone"),
      addressLine: value("shippingAddress"), province: value("province"),
    },
    paymentMethod: value("paymentMethod"), promotionType: value("promotion"),
    voucherCode: value("promotion") === "VOUCHER" ? value("voucherCode") : undefined,
  });
  return response.data.data;
}
