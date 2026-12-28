import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProductRequester } from '../../shared/types/product.types';
import { parseId, parseIfMatch, assertAdmin, handlePrismaError } from './product-validation';
import { conflict, notFound } from '../../shared/utils/product-errors';

export async function removeProduct(
  prisma: PrismaService,
  productId: string,
  ifMatch: string | undefined,
  requester: ProductRequester,
): Promise<void> {
  // Chỉ ADMIN được xóa.
  assertAdmin(requester);

  const id = parseId(productId);
  const expectedVersion = parseIfMatch(ifMatch);
  const actorId = parseId(String(requester.id));

  try {
    await prisma.$transaction(
      async (tx) => {
        const product = await tx.product.findUnique({
          where: { id },
          include: {
            _count: {
              select: {
                variants: true,
                images: true,
                wishlist: true,
                reviews: true,
              },
            },
            ratingStats: true,
          },
        });

        if (!product) {
          throw notFound('Sản phẩm không tồn tại.');
        }

        // Kiểm tra version trước khi xóa.
        if (product.version !== expectedVersion) {
          throw conflict('Phiên bản sản phẩm không khớp.');
        }

        // Historical order lines must remain valid after catalog maintenance.
        const variantWhere = { variant: { productId: id } };
        const orderCount = await tx.orderItem.count({ where: variantWhere });
        if (orderCount > 0) {
          throw conflict(
            'Sản phẩm đã có trong đơn hàng nên không thể xóa vĩnh viễn. Có thể chuyển sang Ngừng kinh doanh.',
          );
        }

        await tx.cartItem.deleteMany({ where: variantWhere });
        await tx.buyNowSession.deleteMany({ where: variantWhere });
        await tx.pendingInventoryEffect.deleteMany({ where: variantWhere });
        await tx.inventoryAdjustment.deleteMany({ where: variantWhere });
        await tx.inventoryMovement.deleteMany({ where: variantWhere });
        await tx.inventory.deleteMany({ where: variantWhere });
        await tx.review.deleteMany({ where: { productId: id } });
        // Product-owned variants, image links, wishlist, recently viewed and ratings
        // are removed by the schema's cascade. Shared files and size charts stay intact.

        // Xóa có điều kiện version.
        const deleted = await tx.product.deleteMany({
          where: {
            id,
            version: expectedVersion,
          },
        });

        if (deleted.count !== 1) {
          throw conflict('Sản phẩm đã bị thay đổi hoặc xóa.');
        }

        // Ghi nhật ký xóa trong cùng transaction.
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'PRODUCT_DELETE',
            entityType: 'Product',
            entityId: String(id),
            before: {
              name: product.name,
              slug: product.slug,
              baseCode: product.baseCode,
              categoryId: String(product.categoryId),
              price: product.price.toString(),
              status: product.status,
              version: product.version,
            },
            after: {
              deleted: true,
              permanent: true,
            },
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  } catch (error) {
    handlePrismaError(error);
  }
}
