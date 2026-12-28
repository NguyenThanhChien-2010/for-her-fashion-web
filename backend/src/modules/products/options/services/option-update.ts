import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { apiErrorPayload, ErrorCode } from '../../../../common/errors/api-error';
import { ColorPatchDto, SizePatchDto } from '../dto/option-patch.dto';
import type { ProductRequester } from '../../shared/types/product.types';
import { assertOptionRole, optionId, handleOptionError } from './option-validation';
import { badRequest, conflict } from '../../shared/utils/product-errors';

export async function updateColor(
  prisma: PrismaService,
  id: string,
  dto: ColorPatchDto,
  requester: ProductRequester,
) {
  assertOptionRole(requester, true);
  const colorId = optionId('color', id) as number;
  if (!Object.values(dto).some((value) => value !== undefined))
    throw badRequest('Chưa có thông tin cần cập nhật.');
  if (dto.name !== undefined && (typeof dto.name !== 'string' || !dto.name.trim()))
    throw badRequest('Tên màu không được để trống.');
  if (
    dto.skuSuffix !== undefined &&
    (typeof dto.skuSuffix !== 'string' || !/^[A-Za-z0-9]{1,10}$/.test(dto.skuSuffix))
  )
    throw badRequest('Hậu tố SKU không hợp lệ.');
  try {
    return await prisma.$transaction(
      async (tx) => {
        const before = await tx.color.findUnique({
          where: { id: colorId },
          include: { _count: { select: { variants: true } } },
        });
        if (!before)
          throw new NotFoundException(apiErrorPayload(ErrorCode.NOT_FOUND, 'Không tìm thấy màu.'));
        const suffix = dto.skuSuffix?.toUpperCase();
        if (suffix && suffix !== before.skuSuffix && before._count.variants > 0)
          throw conflict('Màu đang có biến thể. Không thể thay đổi hậu tố SKU.');
        const after = await tx.color.update({
          where: { id: colorId },
          data: {
            ...(dto.name !== undefined && { name: dto.name.trim() }),
            ...(suffix !== undefined && { skuSuffix: suffix }),
            ...(dto.hex !== undefined && {
              hex: dto.hex?.toUpperCase() ?? null,
            }),
            version: { increment: 1 },
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: Number(requester.id),
            action: 'COLOR_UPDATE',
            entityType: 'Color',
            entityId: id,
            before,
            after,
          },
        });
        return {
          id: String(after.id),
          name: after.name,
          skuSuffix: after.skuSuffix,
          hex: after.hex,
          groupId: String(after.groupId),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    handleOptionError(error);
  }
}

export async function updateSize(
  prisma: PrismaService,
  code: string,
  dto: SizePatchDto,
  requester: ProductRequester,
) {
  assertOptionRole(requester, false);
  const sizeCode = optionId('size', code) as string;
  if (dto.name === undefined && dto.skuSuffix === undefined)
    throw badRequest('Chưa có thông tin cần cập nhật.');
  if (dto.name !== undefined && (typeof dto.name !== 'string' || !dto.name.trim()))
    throw badRequest('Tên size không được để trống.');
  if (
    dto.skuSuffix !== undefined &&
    (typeof dto.skuSuffix !== 'string' || !/^[A-Za-z0-9]{1,10}$/.test(dto.skuSuffix))
  )
    throw badRequest('Hậu tố SKU không hợp lệ.');
  try {
    return await prisma.$transaction(
      async (tx) => {
        const before = await tx.size.findUnique({
          where: { code: sizeCode },
          include: { _count: { select: { variants: true } } },
        });
        if (!before)
          throw new NotFoundException(apiErrorPayload(ErrorCode.NOT_FOUND, 'Không tìm thấy size.'));
        const suffix = dto.skuSuffix?.toUpperCase();
        if (suffix && suffix !== before.skuSuffix && before._count.variants > 0)
          throw conflict('Size đang có biến thể. Không thể thay đổi hậu tố SKU.');
        const after = await tx.size.update({
          where: { code: sizeCode },
          data: {
            ...(dto.name !== undefined && { name: dto.name.trim() }),
            ...(suffix !== undefined && { skuSuffix: suffix }),
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: Number(requester.id),
            action: 'SIZE_UPDATE',
            entityType: 'Size',
            entityId: sizeCode,
            before,
            after,
          },
        });
        return {
          code: after.code,
          label: after.name,
          skuSuffix: after.skuSuffix,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    handleOptionError(error);
  }
}
