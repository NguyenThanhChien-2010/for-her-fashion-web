import { toPublicProductResponse } from './public-product.mapper';
import type { ProductResponse } from '../../shared/types/product.types';
import type { Prisma } from '@prisma/client';
import type { buildPublicProductInclude } from '../public/public-product.query';

type ProductWithRelations = Prisma.ProductGetPayload<{
  include: ReturnType<typeof buildPublicProductInclude>;
}>;

export function toResponse(
  product: ProductWithRelations,
  imageVariants: Array<{ colorId: number; sizeCode: string; sku: string }> = product.variants,
): ProductResponse {
  const response = toPublicProductResponse(product);
  return {
    ...response,
    images: response.images.map((image, index) => {
      const { colorId, sizeCode, imageCode } = product.images[index];
      if (!sizeCode && imageCode) return { ...image, sku: imageCode };
      const variant =
        sizeCode && imageVariants.find((v) => v.colorId === colorId && v.sizeCode === sizeCode);
      return variant ? { ...image, sizeCode: variant.sizeCode, sku: variant.sku } : image;
    }),
  };
}
