import { Prisma, ProductStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { buildPublicProductInclude } from '../public/public-product.query';
import {
  AdminProductDetailResponse,
  PaginatedProducts,
  AdminProductListFilters,
} from '../../shared/types/product.types';
import { parseId } from './product-validation';
import { toResponse } from '../mappers/admin-product.mapper';
import { badRequest, notFound } from '../../shared/utils/product-errors';

export async function listAdmin(
  prisma: PrismaService,
  page = 1,
  limit = 20,
  filters: AdminProductListFilters = {},
): Promise<PaginatedProducts> {
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw badRequest('Phân trang không hợp lệ.');
  }

  const search = filters.search?.trim();
  const categoryId = filters.categoryId === undefined ? undefined : parseId(filters.categoryId);
  const status = filters.status?.trim();
  if (status !== undefined && !Object.values(ProductStatus).includes(status as ProductStatus)) {
    throw badRequest('Trạng thái sản phẩm không hợp lệ.');
  }
  const stock = filters.stock?.trim();
  if (stock !== undefined && stock !== 'IN_STOCK' && stock !== 'OUT_OF_STOCK') {
    throw badRequest('Bộ lọc tồn kho không hợp lệ.');
  }

  const where: Prisma.ProductWhereInput = {
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { baseCode: { contains: search } },
            { variants: { some: { sku: { contains: search } } } },
          ],
        }
      : {}),
    ...(categoryId === undefined ? {} : { categoryId }),
    ...(status === undefined ? {} : { status: status as ProductStatus }),
    ...(stock === 'IN_STOCK'
      ? {
          variants: {
            some: {
              isActive: true,
              inventory: { is: { quantity: { gt: 0 }, syncStatus: 'CONFIRMED' } },
            },
          },
        }
      : stock === 'OUT_OF_STOCK'
        ? {
            NOT: {
              variants: {
                some: {
                  isActive: true,
                  inventory: { is: { quantity: { gt: 0 }, syncStatus: 'CONFIRMED' } },
                },
              },
            },
          }
        : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        ...buildPublicProductInclude(),
        category: { select: { name: true } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: items.map((item) => ({
      ...toResponse(item),
      categoryName: item.category.name,
      inventoryTotal: item.variants.reduce(
        (totalQuantity, variant) =>
          totalQuantity +
          (variant.inventory?.syncStatus === 'CONFIRMED'
            ? Math.max(0, variant.inventory.quantity)
            : 0),
        0,
      ),
      sizes: [...new Set(item.variants.map((variant) => variant.sizeCode))],
    })),
    pagination: {
      page,
      limit,
      total,
    },
  };
}

export async function findAdminOne(
  prisma: PrismaService,
  productId: string,
): Promise<AdminProductDetailResponse> {
  const id = parseId(productId);

  const [product, variants] = await prisma.$transaction([
    prisma.product.findUnique({
      where: { id },
      include: buildPublicProductInclude(),
    }),
    prisma.productVariant.findMany({
      where: { productId: id },
      orderBy: [{ colorId: 'asc' }, { size: { sortOrder: 'asc' } }, { id: 'asc' }],
      select: {
        id: true,
        version: true,
        colorId: true,
        sizeCode: true,
        sku: true,
        manualSku: true,
        price: true,
        isActive: true,
        color: { select: { name: true, hex: true } },
        size: { select: { name: true } },
        inventory: { select: { quantity: true, sourceQuantity: true, syncStatus: true } },
      },
    }),
  ]);

  if (!product) {
    throw notFound('Sản phẩm không tồn tại.');
  }

  return {
    ...toResponse(product, variants),
    variants: variants.map((variant) => ({
      id: String(variant.id),
      version: variant.version,
      colorId: String(variant.colorId),
      colorName: variant.color.name,
      colorHex: variant.color.hex,
      sizeCode: variant.sizeCode,
      sizeName: variant.size.name,
      sku: variant.sku,
      manualSku: variant.manualSku,
      price: variant.price === null ? null : Number(variant.price),
      isActive: variant.isActive,
      quantity: variant.inventory?.quantity ?? 0,
      sourceQuantity: variant.inventory?.sourceQuantity ?? null,
      syncStatus: variant.inventory?.syncStatus ?? 'PENDING',
    })),
  };
}
