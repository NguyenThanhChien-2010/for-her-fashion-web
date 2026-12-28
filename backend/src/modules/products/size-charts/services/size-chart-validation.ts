import { Prisma } from '@prisma/client';
import { SizeChartRowDto } from '../dto/size-chart-create.dto';
import { badRequest } from '../../shared/utils/product-errors';

export function parseNumber(value: string | undefined, field: string, fallback: number): number {
  if (value === undefined) {
    return fallback;
  }

  if (!/^[1-9][0-9]*$/.test(value)) {
    throw badRequest(`${field} phải là số nguyên dương.`);
  }

  const result = Number(value);

  if (
    !Number.isSafeInteger(result) ||
    ((field === 'chartId' || field === 'scopeId') && result > 2147483647)
  ) {
    throw badRequest(`${field} vượt phạm vi hỗ trợ.`);
  }

  return result;
}

export function validateRows(rows: SizeChartRowDto[]): void {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw badRequest('Cần ít nhất một dòng số đo.');
  }

  const seen = new Set<string>();

  for (const row of rows) {
    if (typeof row.sizeCode !== 'string' || row.sizeCode.length === 0 || row.sizeCode.length > 10) {
      throw badRequest('Mã size không hợp lệ.');
    }

    if (seen.has(row.sizeCode)) {
      throw badRequest(`Size ${row.sizeCode} bị trùng.`);
    }

    seen.add(row.sizeCode);

    const measurements = row.measurements;

    if (typeof measurements !== 'object' || measurements === null || Array.isArray(measurements)) {
      throw badRequest('measurements phải là object.');
    }

    const entries = Object.entries(measurements);

    for (const [field, value] of entries) {
      if (!field.trim()) {
        throw badRequest('Tên thông số đo không được rỗng.');
      }

      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        throw badRequest(`Số đo ${field} phải lớn hơn 0.`);
      }
    }
  }
}

export function normalizeRows(rows: SizeChartRowDto[]) {
  return rows
    .map((row) => ({
      sizeCode: row.sizeCode,
      measurements: Object.fromEntries(
        Object.entries(row.measurements).sort(([a], [b]) => a.localeCompare(b)),
      ),
    }))
    .sort((a, b) => a.sizeCode.localeCompare(b.sizeCode));
}

export async function validateSizeCodes(
  tx: Prisma.TransactionClient,
  rows: SizeChartRowDto[],
): Promise<void> {
  const codes = rows.map((row) => row.sizeCode);

  const sizes = await tx.size.findMany({
    where: {
      code: { in: codes },
      isActive: true,
    },
    select: { code: true },
  });

  if (sizes.length !== codes.length) {
    throw badRequest('Có mã size không tồn tại hoặc đã ngừng sử dụng.');
  }
}
