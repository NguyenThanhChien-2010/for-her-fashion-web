import { Prisma, ProductStatus, SyncState } from "@prisma/client";

interface PublicProductImageRecord {
  fileId: number;
  colorId: number | null;
  sortOrder: number;
  file: { storageKey: string };
}

interface PublicProductVariantRecord {
  id: number;
  sku: string;
  sizeCode: string;
  colorId: number;
  color: {
    id: number;
    name: string;
    hex: string | null;
  };
  inventory: {
    quantity: number;
    syncStatus: SyncState;
  } | null;
}

export interface PublicProductRecord {
  id: number;
  name: string;
  slug: string;
  baseCode: string;
  additionalSkus?: Prisma.JsonValue;
  categoryId: number;
  sizeChartId: number | null;
  description: string | null;
  productDetails: string | null;
  price: Prisma.Decimal;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  status: ProductStatus;
  version: number;
  images: PublicProductImageRecord[];
  variants?: PublicProductVariantRecord[];
  wishlist?: Array<{ userId: number }>;
}

function mapImages(product: PublicProductRecord) {
  return product.images.map((image) => ({
    fileId: String(image.fileId),
    colorId: image.colorId === null ? null : String(image.colorId),
    sortOrder: image.sortOrder,
    url: `/uploads/${image.file.storageKey}`,
  }));
}

function hasConfirmedStock(variant: PublicProductVariantRecord): boolean {
  return (
    variant.inventory?.syncStatus === SyncState.CONFIRMED &&
    variant.inventory.quantity > 0
  );
}

function mapColors(product: PublicProductRecord) {
  const colors = new Map<
    number,
    { id: string; name: string; hex: string | null; available: boolean }
  >();

  for (const variant of product.variants ?? []) {
    const current = colors.get(variant.colorId);
    colors.set(variant.colorId, {
      id: String(variant.color.id),
      name: variant.color.name,
      hex: variant.color.hex,
      available: (current?.available ?? false) || hasConfirmedStock(variant),
    });
  }

  return [...colors.values()];
}

function mapVariants(product: PublicProductRecord) {
  return (product.variants ?? []).map((variant) => ({
    id: String(variant.id),
    sku: variant.sku,
    sizeCode: variant.sizeCode,
    colorId: String(variant.colorId),
    available: hasConfirmedStock(variant),
  }));
}

function productAvailability(product: PublicProductRecord) {
  const variants = product.variants ?? [];

  if (variants.some(hasConfirmedStock)) {
    return "AVAILABLE" as const;
  }

  if (
    variants.some(
      (variant) => variant.inventory?.syncStatus === SyncState.CONFIRMED,
    )
  ) {
    return "OUT_OF_STOCK" as const;
  }

  return "UNAVAILABLE" as const;
}

function calculateSalePrice(product: PublicProductRecord): number {
  const price = Number(product.price);
  return Math.round((price * (100 - product.discountPercent)) / 100);
}

export function toPublicProductSearchItem(product: PublicProductRecord) {
  return {
    id: String(product.id),
    baseCode: product.baseCode,
    categoryId: String(product.categoryId),
    sizeChartId:
      product.sizeChartId === null ? null : String(product.sizeChartId),
    name: product.name,
    slug: product.slug,
    price: Number(product.price),
    salePrice: calculateSalePrice(product),
    discountPercent: product.discountPercent,
    isNew: product.isNew,
    isBestSeller: product.isBestSeller,
    isWishlisted: (product.wishlist?.length ?? 0) > 0,
    images: mapImages(product),
    colors: mapColors(product),
    variants: mapVariants(product),
    availability: productAvailability(product),
  };
}

export function toPublicProductResponse(product: PublicProductRecord) {
  return {
    ...(Array.isArray(product.additionalSkus) && {
      additionalSkus: product.additionalSkus.filter((sku): sku is string => typeof sku === "string"),
    }),
    id: String(product.id),
    name: product.name,
    slug: product.slug,
    baseCode: product.baseCode,
    categoryId: String(product.categoryId),
    sizeChartId:
      product.sizeChartId === null ? null : String(product.sizeChartId),
    price: Number(product.price),
    salePrice: calculateSalePrice(product),
    discountPercent: product.discountPercent,
    isNew: product.isNew,
    isBestSeller: product.isBestSeller,
    isWishlisted: (product.wishlist?.length ?? 0) > 0,
    ...(product.description !== null
      ? { description: product.description }
      : {}),
    ...(product.productDetails !== null
      ? { productDetails: product.productDetails }
      : {}),
    status: product.status,
    imageFileIds: product.images.map((image) => String(image.fileId)),
    images: mapImages(product),
    colors: mapColors(product),
    variants: mapVariants(product),
    availability: productAvailability(product),
    version: product.version,
  };
}
