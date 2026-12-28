import { Prisma, ProductStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProductPatchDto } from '../dto/product-patch.dto';
import { saveImageVariants } from './image-variant';
import { buildPublicProductInclude } from '../public/public-product.query';
import { ProductRequester, ProductResponse } from '../../shared/types/product.types';
import {
  parseId,
  normalizeSkus,
  assertPatchPermission,
  handlePrismaError,
} from './product-validation';
import { toResponse } from '../mappers/admin-product.mapper';
import { parseProductImages, validateProductImages } from './product-images';
import { badRequest, conflict, notFound } from '../../shared/utils/product-errors';

export async function updateProduct(
  prisma: PrismaService,
  productId: string,
  dto: ProductPatchDto,
  requester: ProductRequester,
): Promise<ProductResponse> {
  assertPatchPermission(dto, requester);

  if (!Number.isSafeInteger(dto.version) || dto.version < 1 || dto.version > 2147483647) {
    throw badRequest('Version không hợp lệ.');
  }

  const changes = Object.entries(dto).filter(
    ([key, value]) => key !== 'version' && value !== undefined,
  );

  if (changes.length === 0) {
    throw badRequest('Phải có ít nhất một trường cần cập nhật.');
  }

  const id = parseId(productId);
  const actorId = parseId(String(requester.id));

  const data: Prisma.ProductUncheckedUpdateManyInput = {
    version: { increment: 1 },
  };

  if (dto.name !== undefined) {
    if (!dto.name.trim()) {
      throw badRequest('Tên sản phẩm không được để trống.');
    }

    data.name = dto.name.trim();
  }

  if (dto.slug !== undefined) {
    if (!dto.slug.trim()) {
      throw badRequest('Slug không được để trống.');
    }

    data.slug = dto.slug.trim();
  }

  if (dto.baseCode !== undefined) {
    if (!dto.baseCode.trim()) {
      throw badRequest('Mã sản phẩm không được để trống.');
    }

    data.baseCode = dto.baseCode.trim();
  }
  if (dto.additionalSkus !== undefined) {
    data.additionalSkus = normalizeSkus(dto.additionalSkus);
  }

  if (dto.categoryId !== undefined) {
    data.categoryId = parseId(dto.categoryId);
  }

  if (dto.sizeChartId !== undefined) {
    data.sizeChartId = dto.sizeChartId === null ? null : parseId(dto.sizeChartId);
  }

  if (dto.price !== undefined) {
    data.price = new Prisma.Decimal(dto.price);
  }

  if (dto.discountPercent !== undefined) {
    data.discountPercent = dto.discountPercent;
  }

  if (dto.isNew !== undefined) {
    data.isNew = dto.isNew;
  }

  if (dto.isBestSeller !== undefined) {
    data.isBestSeller = dto.isBestSeller;
  }

  if (dto.description !== undefined) {
    data.description = dto.description;
  }

  if (dto.productDetails !== undefined) {
    data.productDetails = dto.productDetails;
  }

  if (dto.status !== undefined) {
    data.status = ProductStatus[dto.status];
  }

  const productImages = parseProductImages(dto.images, dto.imageFileIds);

  try {
    return await prisma.$transaction(async (tx) => {
      // Serialize baseCode changes with variant creation.
      if (dto.baseCode !== undefined || productImages?.some((image) => image.sku)) {
        await tx.$queryRaw`
          SELECT id
          FROM products
          WHERE id = ${id}
          FOR UPDATE
        `;
      }

      const current = await tx.product.findUnique({
        where: { id },
        include: buildPublicProductInclude(),
      });

      if (!current) {
        throw notFound('Sản phẩm không tồn tại.');
      }

      if (current.version !== dto.version) {
        throw conflict('Sản phẩm đã được cập nhật bởi yêu cầu khác.');
      }

      // Không đổi baseCode nếu đã tồn tại SKU.
      if (dto.baseCode !== undefined && dto.baseCode.trim() !== current.baseCode) {
        const variantCount = await tx.productVariant.count({
          where: { productId: id },
        });

        if (variantCount > 0) {
          throw conflict('Không thể đổi mã gốc khi sản phẩm đã có biến thể.');
        }
      }

      if (dto.categoryId !== undefined) {
        const category = await tx.category.findUnique({
          where: {
            id: parseId(dto.categoryId),
          },
          select: { id: true },
        });

        if (!category) {
          throw notFound('Danh mục không tồn tại.');
        }
      }

      if (dto.sizeChartId !== undefined && dto.sizeChartId !== null) {
        const sizeChart = await tx.sizeChart.findUnique({
          where: { id: parseId(dto.sizeChartId) },
          select: { id: true },
        });
        if (!sizeChart) throw notFound('Bảng size không tồn tại.');
      }

      if (productImages !== undefined) {
        await validateProductImages(tx, productImages);
      }

      const updatedCount = await tx.product.updateMany({
        where: {
          id,
          version: dto.version,
        },
        data,
      });

      if (updatedCount.count !== 1) {
        throw conflict('Version đã thay đổi. Vui lòng tải lại sản phẩm.');
      }

      if (productImages !== undefined) {
        await saveImageVariants(tx, id, productImages, actorId);
        await tx.productImage.deleteMany({
          where: { productId: id },
        });

        if (productImages.length > 0) {
          await tx.productImage.createMany({
            data: productImages.map((image) => ({
              productId: id,
              fileId: image.fileId,
              colorId: image.colorId,
              sizeCode: image.sizeCode,
              imageCode: image.imageCode,
              sortOrder: image.sortOrder,
            })),
          });
        }
      }

      const updated = await tx.product.findUniqueOrThrow({
        where: { id },
        include: buildPublicProductInclude(),
      });

      const before = toResponse(current);
      const after = toResponse(updated);

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'PRODUCT_UPDATE',
          entityType: 'Product',
          entityId: String(id),
          before: before as unknown as Prisma.JsonObject,
          after: after as unknown as Prisma.JsonObject,
        },
      });

      return after;
    });
  } catch (error) {
    handlePrismaError(error);
  }
}
