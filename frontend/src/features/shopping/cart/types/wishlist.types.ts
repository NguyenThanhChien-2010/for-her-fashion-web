import type { HomeProduct } from "@/features/home/types/home.types";

export interface Favorite extends Omit<HomeProduct, "id" | "name" | "baseCode" | "categoryId" | "isWishlisted" | "variants"> {
  productId: string;
  productName: string;
}
