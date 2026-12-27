import type { HomeProduct } from "@/features/home/types/home.types";

export interface ProductDetail extends HomeProduct {
  additionalSkus?: string[];
  description?: string;
  productDetails?: string;
  status: string;
  version: number;
}

export interface ProductSizeChart {
  id: string;
  name: string;
  unit: string;
  instructions?: string;
  rows: { sizeCode: string; measurements: Record<string, number> }[];
}
