import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import {
  hashIdempotencyRequest,
  IdempotencyService,
} from '../../../../common/services/idempotency.service';
import { apiErrorPayload, ErrorCode } from '../../../../common/errors/api-error';
import { ColorCreateDto } from '../dto/color-create.dto';
import { SizeCreateDto } from '../dto/size-create.dto';
import type { ProductRequester } from '../../shared/types/product.types';
import { badRequest, conflict } from '../../shared/utils/product-errors';

const DEFAULT_COLOR_GROUP_NAME = 'Màu chuẩn';

async function generateColorSuffix(tx: Prisma.TransactionClient, name: string) {
  const base =
    name
      .normalize('NFD')
      .toUpperCase()
      .replace(/Đ/g, 'D')
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 10) || 'MAU';
  const existing = await tx.color.findMany({
    where: { skuSuffix: { startsWith: base.slice(0, 6) } },
    select: { skuSuffix: true },
  });
  const used = new Set(existing.map((color) => color.skuSuffix.toUpperCase()));
  if (!used.has(base)) return base;
  for (let n = 2; n <= 9999; n++) {
    const digits = String(n);
    const suffix = base.slice(0, 10 - digits.length) + digits;
    if (!used.has(suffix)) return suffix;
  }
  throw new ConflictException(apiErrorPayload(ErrorCode.CONFLICT, 'Không còn mã màu khả dụng.'));
}

export async function createColor(
  idempotency: IdempotencyService,
  dto: ColorCreateDto,
  idempotencyKey: string,
  requester: ProductRequester,
) {
  if (requester.role !== UserRole.ADMIN) {
    throw new ForbiddenException(
      apiErrorPayload(ErrorCode.FORBIDDEN, 'Chỉ ADMIN được tạo màu chuẩn.'),
    );
  }

  const name = dto.name.trim();
  const skuSuffix = dto.skuSuffix?.trim().toUpperCase();
  const hex = dto.hex?.trim().toUpperCase() ?? null;
  const actorId = Number(requester.id);

  if (!name || name.length > 60) {
    throw badRequest('Tên màu phải có từ 1 đến 60 ký tự.');
  }

  if (skuSuffix !== undefined && !/^[A-Z0-9]{1,10}$/.test(skuSuffix)) {
    throw badRequest('Hậu tố SKU chỉ được chứa 1–10 chữ cái ASCII hoặc chữ số.');
  }

  if (hex !== null && !/^#[0-9A-F]{6}$/.test(hex)) {
    throw badRequest('Mã màu phải có định dạng HEX #RRGGBB.');
  }

  if (!Number.isSafeInteger(actorId) || actorId < 1 || actorId > 2147483647) {
    throw badRequest('ID tài khoản không hợp lệ.');
  }

  try {
    return await idempotency.execute(
      String(actorId),
      idempotencyKey,
      'admin.colors.create',
      async (tx) => {
        const group = await tx.colorGroup.upsert({
          where: { name: DEFAULT_COLOR_GROUP_NAME },
          update: { name: DEFAULT_COLOR_GROUP_NAME },
          create: { name: DEFAULT_COLOR_GROUP_NAME },
          select: { id: true },
        });

        const color = await tx.color.create({
          data: {
            name,
            skuSuffix: skuSuffix ?? (await generateColorSuffix(tx, name)),
            hex,
            groupId: group.id,
          },
          select: {
            id: true,
            name: true,
            skuSuffix: true,
            hex: true,
            groupId: true,
          },
        });

        const response = {
          id: String(color.id),
          name: color.name,
          skuSuffix: color.skuSuffix,
          hex: color.hex,
          groupId: String(color.groupId),
        };

        await tx.auditLog.create({
          data: {
            actorId,
            action: 'COLOR_CREATE',
            entityType: 'Color',
            entityId: String(color.id),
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
        skuSuffix,
        hex,
        groupName: DEFAULT_COLOR_GROUP_NAME,
      }),
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('Tên màu hoặc hậu tố SKU đã tồn tại.');
    }

    throw error;
  }
}

export async function createSize(
  idempotency: IdempotencyService,
  dto: SizeCreateDto,
  idempotencyKey: string,
  requester: ProductRequester,
) {
  if (requester.role !== UserRole.ADMIN && requester.role !== UserRole.STAFF) {
    throw new ForbiddenException(
      apiErrorPayload(ErrorCode.FORBIDDEN, 'Chỉ ADMIN hoặc STAFF được tạo size.'),
    );
  }

  const code = dto.code.trim().toUpperCase();
  const name = dto.name.trim();
  const skuSuffix = dto.skuSuffix?.trim().toUpperCase() ?? code;
  const actorId = Number(requester.id);

  if (!/^[A-Z0-9]{1,10}$/.test(code)) {
    throw badRequest('Mã size chỉ được chứa 1–10 chữ cái ASCII hoặc chữ số.');
  }
  if (!name || name.length > 60) {
    throw badRequest('Tên size phải có từ 1 đến 60 ký tự.');
  }
  if (!/^[A-Z0-9]{1,10}$/.test(skuSuffix)) {
    throw badRequest('Hậu tố SKU chỉ được chứa 1–10 chữ cái ASCII hoặc chữ số.');
  }
  if (!Number.isSafeInteger(actorId) || actorId < 1 || actorId > 2147483647) {
    throw badRequest('ID tài khoản không hợp lệ.');
  }

  try {
    return await idempotency.execute(
      String(actorId),
      idempotencyKey,
      'admin.sizes.create',
      async (tx) => {
        const maxSortOrder = await tx.size.aggregate({
          _max: { sortOrder: true },
        });
        const sortOrder = (maxSortOrder._max.sortOrder ?? -1) + 1;
        if (!Number.isSafeInteger(sortOrder) || sortOrder > 2147483647) {
          throw badRequest('Không thể xác định thứ tự hiển thị cho size mới.');
        }

        const size = await tx.size.create({
          data: { code, name, skuSuffix, sortOrder },
          select: { code: true, name: true, skuSuffix: true },
        });
        const response = {
          code: size.code,
          label: size.name,
          skuSuffix: size.skuSuffix,
        };

        await tx.auditLog.create({
          data: {
            actorId,
            action: 'SIZE_CREATE',
            entityType: 'Size',
            entityId: size.code,
            after: response as unknown as Prisma.JsonObject,
          },
        });

        return {
          statusCode: 201,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({ code, name, skuSuffix }),
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('Mã size hoặc hậu tố SKU đã tồn tại.');
    }
    throw error;
  }
}
