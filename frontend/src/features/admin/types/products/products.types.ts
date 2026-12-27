export type ProductStatus = "ACTIVE" | "HIDDEN" | "DISCONTINUED";

export interface AdminColor {
  id: string;
  name: string;
  skuSuffix: string;
  hex: string | null;
}

export interface AdminSize {
  code: string;
  label: string;
}

export interface AdminSizeChart {
  id: string;
  name: string;
}

export interface AdminProductImage {
  sku?: string;
  sizeCode?: string;
  fileId: string;
  colorId: string | null;
  sortOrder: number;
  url: string;
}

export interface AdminProductVariant {
  manualSku: boolean;
  id: string;
  version: number;
  colorId: string;
  colorName: string;
  colorHex: string | null;
  sizeCode: string;
  sizeName: string;
  sku: string;
  price: number | null;
  isActive: boolean;
  quantity: number;
  sourceQuantity: number | null;
  syncStatus: "PENDING" | "CONFIRMED" | "NEEDS_RECONCILIATION";
}

export interface AdminProduct {
  additionalSkus?: string[];
  id: string;
  version: number;
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  sizeChartId: string | null;
  price: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  description?: string;
  productDetails?: string;
  status: ProductStatus;
  images: AdminProductImage[];
  variants: AdminProductVariant[];
}

export interface AdminProductListItem {
  additionalSkus?: string[];
  id: string;
  version: number;
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  categoryName: string;
  price: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  status: ProductStatus;
  availability: "AVAILABLE" | "OUT_OF_STOCK" | "UNAVAILABLE";
  inventoryTotal: number;
  sizes: string[];
  images: AdminProductImage[];
}

export interface AdminProductListParams {
  page: number;
  limit: number;
  search?: string;
  categoryId?: string;
  status?: ProductStatus;
  stock?: "IN_STOCK" | "OUT_OF_STOCK";
}

export interface AdminProductListPage {
  items: AdminProductListItem[];
  pagination: { page: number; limit: number; total: number };
}

export interface ProductInput {
  additionalSkus?: string[];
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  sizeChartId?: string | null;
  price: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  description: string;
  productDetails: string;
  images: Array<{ fileId: string; colorId: string; sku?: string; sizeCode?: string }>;
  status: ProductStatus;
}

export interface UploadedProductFile {
  id: string;
  url: string;
}
