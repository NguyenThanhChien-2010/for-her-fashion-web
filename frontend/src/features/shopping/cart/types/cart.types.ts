import type { ProductImage } from "@/features/home/types/home.types";

export interface CartLine {
  id: string;
  variantId: string;
  productName: string;
  slug: string;
  images: ProductImage[];
  color: { id: string; name: string };
  size: { code: string };
  quantity: number;
  selected: boolean;
  unitPrice: number;
  originalUnitPrice: number;
  availableQuantity: number;
  eligible: boolean;
  ineligibleReason: string | null;
}

export interface Cart { version: number; items: CartLine[] }
export type Change =
  | { quantity: number; id: string }
  | { selectedItemIds: string[] }
  | { itemIds: string[] };
