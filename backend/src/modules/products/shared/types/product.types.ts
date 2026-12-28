import type { ProductStatus, UserRole } from '@prisma/client';

export interface ProductRequester {
  id: number | string;
  role: UserRole;
}

export interface ProductResponse {
  additionalSkus?: string[];
  id: string;
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  sizeChartId: string | null;
  price: number;
  salePrice: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  isWishlisted: boolean;
  description?: string;
  productDetails?: string;
  status: ProductStatus;
  imageFileIds: string[];
  images: ProductImageResponse[];
  colors: ProductColorResponse[];
  availability: 'AVAILABLE' | 'OUT_OF_STOCK' | 'UNAVAILABLE';
  version: number;
}

export interface AdminProductVariantResponse {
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
  syncStatus: string;
}

export interface AdminProductDetailResponse extends ProductResponse {
  variants: AdminProductVariantResponse[];
}

export interface ProductImageResponse {
  sku?: string;
  sizeCode?: string;
  fileId: string;
  colorId: string | null;
  sortOrder: number;
  url: string;
}

export interface ProductColorResponse {
  id: string;
  name: string;
  hex: string | null;
  available: boolean;
}

export interface PaginatedProducts {
  items: AdminProductListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface AdminProductListItem extends ProductResponse {
  categoryName: string;
  inventoryTotal: number;
  sizes: string[];
}

export interface AdminProductListFilters {
  search?: string;
  categoryId?: string;
  status?: string;
  stock?: string;
}
