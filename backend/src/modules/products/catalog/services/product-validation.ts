import { Prisma, UserRole } from '@prisma/client';
import { ProductPatchDto } from '../dto/product-patch.dto';
import { ProductRequester } from '../../shared/types/product.types';
import { badRequest, conflict, forbidden } from '../../shared/utils/product-errors';

export function parseId(value: string): number {
  if (!/^[1-9][0-9]*$/.test(value)) {
    throw badRequest('ID không hợp lệ.');
  }

  const id = Number(value);

  if (!Number.isSafeInteger(id) || id > 2147483647) {
    throw badRequest('ID vượt quá phạm vi hỗ trợ.');
  }

  return id;
}

export function parseIfMatch(ifMatch: string | undefined): number {
  if (typeof ifMatch !== 'string') {
    throw badRequest('Thiếu header If-Match.');
  }

  const match = /^"([1-9][0-9]*)"$/.exec(ifMatch.trim());

  if (!match) {
    throw badRequest('If-Match phải ở dạng "1", "2", ...');
  }

  return parseId(match[1]);
}

export function assertAdmin(requester: ProductRequester): void {
  if (requester.role !== UserRole.ADMIN) {
    throw forbidden('Chỉ ADMIN được thực hiện thao tác này.');
  }
}

export function normalizeSkus(values: string[]) {
  return [...new Set(values.map((value) => value.trim().toUpperCase()).filter(Boolean))];
}

export function assertManagementRole(requester: ProductRequester): void {
  if (requester.role !== UserRole.ADMIN && requester.role !== UserRole.STAFF) {
    throw forbidden('Bạn không có quyền quản lý sản phẩm.');
  }
}

export function assertPatchPermission(dto: ProductPatchDto, requester: ProductRequester): void {
  assertManagementRole(requester);

  if (requester.role === UserRole.ADMIN) {
    return;
  }

  const allowed = new Set([
    'version',
    'name',
    'categoryId',
    'sizeChartId',
    'discountPercent',
    'description',
    'productDetails',
    'imageFileIds',
    'images',
    'isNew',
    'isBestSeller',
    'status',
  ]);

  if (dto.status === 'ACTIVE') {
    throw forbidden('STAFF không được kích hoạt sản phẩm.');
  }

  // Chỉ kiểm tra trường có giá trị thực sự.
  for (const [key, value] of Object.entries(dto)) {
    if (value === undefined) {
      continue;
    }

    if (!allowed.has(key)) {
      throw forbidden(`STAFF không có quyền cập nhật trường ${key}.`);
    }
  }
}

export function handlePrismaError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      throw conflict('Slug, mã sản phẩm hoặc dữ liệu duy nhất đã tồn tại.');
    }

    if (error.code === 'P2003') {
      throw conflict('Dữ liệu đang được tham chiếu bởi bảng khác.');
    }

    if (error.code === 'P2034') {
      throw conflict('Giao dịch xung đột, vui lòng tải lại và thử lại.');
    }
  }

  throw error;
}
