import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { apiErrorPayload, ErrorCode } from '../../../../common/errors/api-error';
import type { ProductRequester } from '../../shared/types/product.types';
import { assertOptionRole, optionId, handleOptionError } from './option-validation';
import { conflict } from '../../shared/utils/product-errors';

export async function removeOption(
  prisma: PrismaService,
  kind: 'color' | 'size',
  id: string,
  requester: ProductRequester,
) {
  assertOptionRole(requester, true);
  const parsed = optionId(kind, id);
  try {
    await prisma.$transaction(
      async (tx) => {
        if (kind === 'color') {
          const before = await tx.color.findUnique({
            where: { id: parsed as number },
            include: { _count: { select: { variants: true, images: true } } },
          });
          if (!before)
            throw new NotFoundException(
              apiErrorPayload(ErrorCode.NOT_FOUND, 'Không tìm thấy màu.'),
            );
          if (before._count.variants || before._count.images)
            throw conflict('Không thể xóa màu đang được biến thể hoặc ảnh sản phẩm sử dụng.');
          await tx.color.delete({ where: { id: parsed as number } });
          await tx.auditLog.create({
            data: {
              actorId: Number(requester.id),
              action: 'COLOR_DELETE',
              entityType: 'Color',
              entityId: id,
              before,
            },
          });
        } else {
          const before = await tx.size.findUnique({
            where: { code: parsed as string },
            include: {
              _count: { select: { variants: true, chartRows: true } },
            },
          });
          if (!before)
            throw new NotFoundException(
              apiErrorPayload(ErrorCode.NOT_FOUND, 'Không tìm thấy size.'),
            );
          if (before._count.variants || before._count.chartRows)
            throw conflict(
              'Không thể xóa size đang được biến thể hoặc bảng hướng dẫn size sử dụng.',
            );
          await tx.size.delete({ where: { code: parsed as string } });
          await tx.auditLog.create({
            data: {
              actorId: Number(requester.id),
              action: 'SIZE_DELETE',
              entityType: 'Size',
              entityId: parsed as string,
              before,
            },
          });
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    handleOptionError(error);
  }
}
