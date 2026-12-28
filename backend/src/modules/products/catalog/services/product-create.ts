import { ConflictException } from '@nestjs/common';
import { Prisma, ProductStatus } from '@prisma/client';
import {
  hashIdempotencyRequest,
  IdempotencyService,
} from '../../../../common/services/idempotency.service';
import { apiErrorPayload, ErrorCode } from '../../../../common/errors/api-error';
import { ProductCreateDto } from '../dto/product-create.dto';
import { saveImageVariants } from './image-variant';
import { buildPublicProductInclude } from '../public/public-product.query';
import { ProductRequester, ProductResponse } from '../../shared/types/product.types';
import {
  parseId,
  normalizeSkus,
  assertManagementRole,
  handlePrismaError,
} from './product-validation';
import { toResponse } from '../mappers/admin-product.mapper';
import { parseProductImages, validateProductImages } from './product-images';
import { badRequest, notFound } from '../../shared/utils/product-errors';

export async function createProduct(
  idempotency: IdempotencyService,
  dto: ProductCreateDto,
  idempotencyKey: string,
  requester: ProductRequester,
): Promise<ProductResponse> {
  assertManagementRole(requester);

  const name = dto.name.trim();
  const slug = dto.slug.trim();
  const baseCode = dto.baseCode.trim();
  const additionalSkus = dto.additionalSkus && normalizeSkus(dto.additionalSkus);

  if (!name || !slug || !baseCode) {
    throw badRequest('Tên, slug và mã sản phẩm không được để trống.');
  }

  const categoryId = parseId(dto.categoryId);
  const sizeChartId = dto.sizeChartId === undefined ? null : parseId(dto.sizeChartId);
  const actorId = parseId(String(requester.id));
  const productImages = parseProductImages(dto.images, dto.imageFileIds) ?? [];

  try {
    const result = await idempotency.execute(
      String(requester.id),
      idempotencyKey,
      'admin.products.create',
      async (tx) => {
        const category = await tx.category.findUnique({
          where: { id: categoryId },
          select: { id: true },
        });

        if (!category) {
          throw notFound('Danh mục không tồn tại.');
        }

        if (sizeChartId !== null) {
          const sizeChart = await tx.sizeChart.findUnique({
            where: { id: sizeChartId },
            select: { id: true },
          });
          if (!sizeChart) throw notFound('Bảng size không tồn tại.');
        }

        await validateProductImages(tx, productImages);

        const existing = await tx.product.findFirst({
          where: {
            OR: [{ slug }, { baseCode }],
          },
          select: { id: true, name: true, slug: true, baseCode: true },
        });

        if (existing) {
          const sameCode = existing.baseCode.toUpperCase() === baseCode.toUpperCase();
          const sameSlug = existing.slug.toLowerCase() === slug.toLowerCase();
          const field =
            sameCode && sameSlug
              ? `Mã ${baseCode} và đường dẫn`
              : sameCode
                ? `Mã ${baseCode}`
                : `Đường dẫn /products/${slug}`;
          throw new ConflictException(
            apiErrorPayload(ErrorCode.CONFLICT, `${field} đã được dùng cho “${existing.name}”.`, [
              { field: 'existingProductId', message: String(existing.id) },
            ]),
          );
        }

        const created = await tx.product.create({
          data: {
            name,
            slug,
            baseCode,
            ...(additionalSkus && { additionalSkus }),
            categoryId,
            sizeChartId,
            price: new Prisma.Decimal(dto.price),
            discountPercent: dto.discountPercent ?? 0,
            isNew: dto.isNew ?? false,
            isBestSeller: dto.isBestSeller ?? false,
            description: dto.description ?? null,
            productDetails: dto.productDetails ?? null,
            status: ProductStatus[dto.status],
            images: {
              create: productImages.map((image) => ({
                fileId: image.fileId,
                colorId: image.colorId,
                sizeCode: image.sizeCode,
                imageCode: image.imageCode,
                sortOrder: image.sortOrder,
              })),
            },
          },
          include: buildPublicProductInclude(),
        });

        await saveImageVariants(tx, created.id, productImages, actorId);
        const response = toResponse(
          productImages.some((image) => image.sku)
            ? await tx.product.findUniqueOrThrow({
                where: { id: created.id },
                include: buildPublicProductInclude(),
              })
            : created,
        );

        await tx.auditLog.create({
          data: {
            actorId,
            action: 'PRODUCT_CREATE',
            entityType: 'Product',
            entityId: String(created.id),
            after: response as unknown as Prisma.JsonObject,
          },
        });

        return {
          statusCode: 201,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({
        name,
        slug,
        baseCode,
        ...(additionalSkus && { additionalSkus }),
        categoryId,
        sizeChartId,
        price: dto.price,
        discountPercent: dto.discountPercent ?? 0,
        isNew: dto.isNew ?? false,
        isBestSeller: dto.isBestSeller ?? false,
        description: dto.description ?? null,
        productDetails: dto.productDetails ?? null,
        ...(dto.images === undefined
          ? {
              imageFileIds: productImages.map((image) => image.fileId),
            }
          : { images: productImages }),
        status: dto.status,
      }),
    );

    return result as unknown as ProductResponse;
  } catch (error) {
    handlePrismaError(error);
  }
}
