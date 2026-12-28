import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { apiErrorPayload, ErrorCode } from '../../../../common/errors/api-error';
import type { ProductRequester } from '../../shared/types/product.types';
import { badRequest, conflict } from '../../shared/utils/product-errors';

export function assertOptionRole(requester: ProductRequester, adminOnly: boolean) {
  if (requester.role !== UserRole.ADMIN && (adminOnly || requester.role !== UserRole.STAFF)) {
    throw new ForbiddenException(apiErrorPayload(ErrorCode.FORBIDDEN));
  }
}

export function optionId(kind: 'color' | 'size', id: string): number | string {
  if (kind === 'color') {
    if (!/^[1-9][0-9]*$/.test(id) || Number(id) > 2147483647)
      throw badRequest('ID màu không hợp lệ.');
    return Number(id);
  }
  if (!/^[A-Za-z0-9]{1,10}$/.test(id)) throw badRequest('Mã size không hợp lệ.');
  return id.toUpperCase();
}

export function handleOptionError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') throw conflict('Tên, mã hoặc hậu tố SKU đã tồn tại.');
    if (error.code === 'P2003' || error.code === 'P2014')
      throw conflict('Dữ liệu đang được sử dụng, không thể xóa.');
    if (error.code === 'P2034') throw conflict('Dữ liệu vừa thay đổi. Vui lòng thử lại.');
    if (error.code === 'P2025') throw new NotFoundException(apiErrorPayload(ErrorCode.NOT_FOUND));
  }
  throw error;
}

export function parsePageLimit(rawPage?: string, rawLimit?: string) {
  const parse = (value: string | undefined, field: string, fallback: number): number => {
    if (value === undefined) {
      return fallback;
    }

    if (!/^[1-9][0-9]*$/.test(value)) {
      throw badRequest(`${field} phải là số nguyên dương.`);
    }

    const result = Number(value);

    if (!Number.isSafeInteger(result)) {
      throw badRequest(`${field} vượt quá phạm vi hỗ trợ.`);
    }

    return result;
  };

  const page = parse(rawPage, 'page', 1);
  const limit = parse(rawLimit, 'limit', 20);

  if (limit > 100) {
    throw badRequest('limit không được lớn hơn 100.');
  }

  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip)) {
    throw badRequest('page vượt quá phạm vi hỗ trợ.');
  }

  return { page, limit, skip };
}
