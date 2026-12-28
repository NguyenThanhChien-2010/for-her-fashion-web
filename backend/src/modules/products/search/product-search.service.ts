import { Prisma, ProductStatus, SyncState } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { toPublicProductSearchItem } from '../catalog/mappers/public-product.mapper';
import { buildPublicProductInclude } from '../catalog/public/public-product.query';
import { parseProductSearch, type PublicProductsQuery } from './product-search.parser';
import { findSearchPage } from './product-search.query';

export async function searchProducts(
  prisma: PrismaService,
  query: PublicProductsQuery,
  userId?: number,
) {
  const params = parseProductSearch(query);
  if (params.keyword || params.sort === 'RELEVANCE') return findSearchPage(prisma, params, userId);
  const {
    sort,
    categoryId,
    minPrice,
    maxPrice,
    minDiscountPercent,
    isNew,
    isBestSeller,
    colorIds,
    sizeCodes,
    skuPrefix,
    inStock,
    skip,
    limit,
    page,
  } = params;
  const where: Prisma.ProductWhereInput = {
    status: ProductStatus.ACTIVE,
  };

  // ========================================
  // BASIC FILTERS
  // ========================================

  if (categoryId !== undefined) {
    where.categoryId = categoryId;
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {
      ...(minPrice !== undefined
        ? {
            gte: new Prisma.Decimal(minPrice),
          }
        : {}),

      ...(maxPrice !== undefined
        ? {
            lte: new Prisma.Decimal(maxPrice),
          }
        : {}),
    };
  }

  if (minDiscountPercent !== undefined) {
    where.discountPercent = { gte: minDiscountPercent };
  }

  if (isNew !== undefined) {
    where.isNew = isNew;
  }

  if (isBestSeller !== undefined) {
    where.isBestSeller = isBestSeller;
  }

  // ========================================
  // SKU FILTERS
  // TẤT CẢ điều kiện trên cùng một variant.
  // ========================================

  const hasSkuFilter =
    colorIds !== undefined ||
    sizeCodes !== undefined ||
    skuPrefix !== undefined ||
    inStock === true;

  if (hasSkuFilter) {
    const variantWhere: Prisma.ProductVariantWhereInput = {
      isActive: true,
    };

    if (colorIds !== undefined) {
      variantWhere.colorId = {
        in: colorIds,
      };
    }

    if (sizeCodes !== undefined) {
      variantWhere.sizeCode = {
        in: sizeCodes,
      };
    }

    if (skuPrefix !== undefined) {
      variantWhere.OR = skuPrefix.map((prefix) => ({ sku: { startsWith: prefix } }));
    }

    if (inStock === true) {
      variantWhere.inventory = {
        is: {
          quantity: {
            gt: 0,
          },
          syncStatus: SyncState.CONFIRMED,
        },
      };
    }

    // Một ProductVariant duy nhất phải đáp ứng
    // đồng thời màu, size và tồn kho.
    where.variants = {
      some: variantWhere,
    };
  }

  // ========================================
  // SORT
  // ========================================

  let orderBy: Prisma.ProductOrderByWithRelationInput[];

  switch (sort) {
    case 'PRICE_ASC':
      orderBy = [
        {
          price: Prisma.SortOrder.asc,
        },
        {
          id: Prisma.SortOrder.desc,
        },
      ];
      break;

    case 'PRICE_DESC':
      orderBy = [
        {
          price: Prisma.SortOrder.desc,
        },
        {
          id: Prisma.SortOrder.desc,
        },
      ];
      break;

    default:
      orderBy = [
        {
          createdAt: Prisma.SortOrder.desc,
        },
        {
          id: Prisma.SortOrder.desc,
        },
      ];
  }

  // ========================================
  // DATABASE QUERY
  // ========================================

  const [total, products] = await Promise.all([
    prisma.product.count({
      where,
    }),

    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: buildPublicProductInclude(userId),
    }),
  ]);

  return {
    items: products.map((product) => toPublicProductSearchItem(product)),

    pagination: {
      page,
      limit,
      total,
    },
  };
}
