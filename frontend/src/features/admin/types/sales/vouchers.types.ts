import type { voucherStatuses } from "../../api/sales/vouchers.api";

export interface VoucherInput {
  code: string;
  percent: number;
  maxDiscountAmount: number;
  minSubtotal: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  showAtCheckout: boolean;
  showInWallet: boolean;
}
export interface Voucher extends VoucherInput {
  id: string;
  version: number;
  status: keyof typeof voucherStatuses;
}
