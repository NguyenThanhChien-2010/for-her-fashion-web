import type { UserAddress } from "@/features/customer-account/types/customer-account.types";
import type { Context, PaymentMethod, Promotion } from "./checkout.types";

export type RestoredCheckout = {
  customer: string;
  context: Context;
  paymentMethod: PaymentMethod | "MOMO";
  address: Pick<UserAddress, "recipientName" | "phone" | "addressLine">;
  promotion: Promotion;
};
