import type { CartLine } from "@/features/shopping/cart/types/cart.types";

export type PaymentMethod = "VNPAY" | "COD";
export type Promotion = "NONE" | "MEMBER" | "BIRTHDAY" | "VOUCHER";
export type Benefits = Partial<Record<"MEMBER" | "BIRTHDAY", number>>;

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

export interface Order {
  id: string;
  code: string;
  kiotOrderCode: string | null;
  syncStatus: string;
  paymentMethod: PaymentMethod | "MOMO";
  paymentStatus: string;
  status: string;
  totalAmount: number;
}
