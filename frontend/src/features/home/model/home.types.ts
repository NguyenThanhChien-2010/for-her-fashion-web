export interface ApiEnvelope<T> {
  data: T;
  traceId: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: Pagination;
}

export type BannerPosition = "HOME_HERO" | "HOME_AO_DAI" | "HOME_BLOG" | "ABOUT";

export interface HomeBanner {
  articleSlug?: string;
  id: string;
  imageUrl: string;
  buttonText: string | null;
  linkUrl: string | null;
  position: BannerPosition;
  sortOrder: number;
  cropX: number;
  cropY: number;
  cropZoom: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  isVisible: boolean;
}

export interface ProductImage {
  fileId: string;
  colorId: string | null;
  sortOrder: number;
  url: string;
}

export interface ProductColor {
  id: string;
  name: string;
  hex: string | null;
  available: boolean;
}

export interface ProductVariant {
  id: string;
  sku: string;
  sizeCode: string;
  colorId: string;
  available: boolean;
}

export interface HomeProduct {
  id: string;
  baseCode: string;
  categoryId: string;
  name: string;
  slug: string;
  price: number;
  salePrice: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  isWishlisted: boolean;
  images: ProductImage[];
  colors: ProductColor[];
  variants: ProductVariant[];
  availability: "AVAILABLE" | "OUT_OF_STOCK" | "UNAVAILABLE";
}

export interface HomeData {
  heroBanners: HomeBanner[];
  aoDaiBanners: HomeBanner[];
  blogBanners: HomeBanner[];
  newArrivals: HomeProduct[];
  aoDaiProducts: HomeProduct[];
  aoDaiCategorySlug?: string;
  officeProducts: HomeProduct[];
  dressProducts: HomeProduct[];
  dressCategorySlug?: string;
}
