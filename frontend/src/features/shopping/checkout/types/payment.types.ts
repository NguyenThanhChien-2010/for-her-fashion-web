import type { readOrder } from "../api/orders.api";

export type Order = Awaited<ReturnType<typeof readOrder>>;
export type ReceiptState = "cancelled" | "paid" | "cod" | "verifying" | "failed" | "pending";

export interface ExistingCheckout {
  order: Order;
  busy: boolean;
  error: string | null;
  submit: (method: Order["paymentMethod"]) => void;
}
