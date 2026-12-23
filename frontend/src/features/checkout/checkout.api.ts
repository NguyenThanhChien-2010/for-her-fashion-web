import type { CartLine } from "@/features/cart/model/cart.store";
import type { CustomerOrder } from "@/features/customer-account/api/customer-account.api";
import { postOnce } from "@/features/cart/model/customer";
import { httpClient } from "@/shared/api/httpClient";
import type { ApiEnvelope } from "@/features/home/model/home.types";

export type PaymentMethod = "VNPAY" | "COD";
export type Promotion = "NONE" | "MEMBER" | "BIRTHDAY" | "VOUCHER";
type Benefits = Partial<Record<"MEMBER" | "BIRTHDAY", number>>;

export async function getCheckoutBenefits(contextId: string) {
  const response = await httpClient.get<ApiEnvelope<Benefits>>(
    "/checkout/contexts/" + encodeURIComponent(contextId) + "/benefits",
  );
  return response.data.data;
}

export interface Context {
  id: string;
  items: CartLine[];
}
export interface Quote extends Context {
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  requiresVerification: boolean;
}

interface Order {
  id: string;
  code: string;
  kiotOrderCode: string | null;
  syncStatus: string;
  paymentMethod: PaymentMethod | "MOMO";
  paymentStatus: string;
  status: string;
  totalAmount: number;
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

export function startPayment(order: Order, key: string) {
  if (order.paymentMethod === "COD") {
    throw new Error("Phương thức này không hỗ trợ thanh toán trực tuyến.");
  }
  const gateway = order.paymentMethod === "MOMO" ? "momo" : "vnpay";
  return postOnce<{ paymentUrl: string | null; status: string; expiresAt: string }>(
    "/orders/" + order.id + "/" + gateway + "-attempts", {}, key,
  );
}

export function isDemoPayment(url?: string | null) {
  return url?.toLowerCase() === "https://sandbox.vnpayment.vn/tryitnow/home/createorder";
}

export async function confirmDemoPayment(orderId: string, key: string) {
  const result = await postOnce<{ RspCode: string }>(
    "/orders/" + orderId + "/vnpay-test-confirm", { transactionNo: "DEMO-" + key }, "confirm-" + key,
  );
  return result.RspCode === "00";
}

export function switchOrderToCod(orderId: string, key: string) {
  return postOnce<{ paymentMethod: string }>(
    "/orders/" + encodeURIComponent(orderId) + "/switch-to-cod", {}, key,
  );
}
