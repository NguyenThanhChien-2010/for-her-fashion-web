export interface Offer {
  code: string;
  percent: number;
  maxDiscountAmount: number | null;
  minSubtotal: number;
  endsAt: string;
}

export type Selection = { subtotal: number; value: string; onSelect: (code: string) => void };
