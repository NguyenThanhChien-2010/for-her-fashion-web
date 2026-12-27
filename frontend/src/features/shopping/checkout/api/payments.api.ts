import { postOnce } from "@/features/shopping/cart/api/customer.api";
import type { Order } from "../types/checkout.types";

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
