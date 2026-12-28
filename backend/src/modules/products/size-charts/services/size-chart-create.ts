import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { IdempotencyService } from '../../../../common/services/idempotency.service';
import { SizeChartCreateDto } from '../dto/size-chart-create.dto';
import type { ProductRequester } from '../../shared/types/product.types';
import {
  parseNumber,
  validateRows,
  normalizeRows,
  validateSizeCodes,
} from './size-chart-validation';
import { badRequest, conflict, notFound } from '../../shared/utils/product-errors';

export async function createChart(
  idempotency: IdempotencyService,
  dto: SizeChartCreateDto,
  idempotencyKey: string,
  requester: ProductRequester,
) {
  const scopeId = dto.scopeId === undefined ? undefined : parseNumber(dto.scopeId, 'scopeId', 0);
  if (dto.scopeType === 'GROUP' && scopeId === undefined)
    throw badRequest('Vui lòng chọn danh mục áp dụng.');

  const name = dto.name.trim();

  if (!name || name.length > 150) {
    throw badRequest('Tên bảng số đo không hợp lệ.');
  }

  if (dto.unit !== 'cm') {
    throw badRequest('Đơn vị hiện hỗ trợ là cm.');
  }

  if (dto.scopeType !== 'PRODUCT' && dto.scopeType !== 'GROUP') {
    throw badRequest('scopeType không hợp lệ.');
  }

  if (dto.instructions !== undefined && typeof dto.instructions !== 'string') {
    throw badRequest('instructions phải là chuỗi.');
  }

  validateRows(dto.rows);

  const normalizedRows = normalizeRows(dto.rows);

  const requestHash = createHash('sha256')
    .update(
      JSON.stringify({
        name,
        scopeType: dto.scopeType,
        scopeId,
        unit: dto.unit,
        ...(dto.instructions !== undefined ? { instructions: dto.instructions } : {}),
        rows: normalizedRows,
      }),
    )
    .digest('hex');

  try {
    return await idempotency.execute(
      String(requester.id),
      idempotencyKey,
      'admin.size-charts.create',

      async (tx) => {
        // 1. KIỂM TRA PHẠM VI

        if (scopeId !== undefined && dto.scopeType === 'PRODUCT') {
          const product = await tx.product.findUnique({
            where: { id: scopeId },
            select: {
              id: true,
              sizeChartId: true,
            },
          });

          if (!product) {
            throw notFound('Sản phẩm không tồn tại.');
          }

          if (product.sizeChartId !== null) {
            throw conflict('Sản phẩm đã có bảng số đo riêng.');
          }
        } else if (scopeId !== undefined) {
          const category = await tx.category.findUnique({
            where: { id: scopeId },
            select: {
              id: true,
              sizeChartId: true,
            },
          });

          if (!category) {
            throw notFound('Danh mục không tồn tại.');
          }

          if (category.sizeChartId !== null) {
            throw conflict('Danh mục đã được gắn bảng số đo.');
          }
        }

        // 2. KIỂM TRA SIZE

        await validateSizeCodes(tx, dto.rows);

        // 3. TẠO BẢNG VÀ DÒNG SỐ ĐO

        const chart = await tx.sizeChart.create({
          data: {
            name,
            unit: 'cm',
            ...(dto.instructions !== undefined ? { instructions: dto.instructions } : {}),
            isActive: true,
            rows: {
              create: normalizedRows.map((row) => ({
                sizeCode: row.sizeCode,
                measurements: row.measurements as Prisma.InputJsonObject,
              })),
            },
          },
        });

        // 4. GẮN BẢNG VỚI PHẠM VI

        let updatedCount = 1;

        if (scopeId !== undefined && dto.scopeType === 'PRODUCT') {
          const updated = await tx.product.updateMany({
            where: {
              id: scopeId,
              sizeChartId: null,
            },
            data: {
              sizeChartId: chart.id,
            },
          });

          updatedCount = updated.count;
        } else if (scopeId !== undefined) {
          const updated = await tx.category.updateMany({
            where: {
              id: scopeId,
              sizeChartId: null,
            },
            data: {
              sizeChartId: chart.id,
            },
          });

          updatedCount = updated.count;
        }

        if (updatedCount !== 1) {
          throw conflict('Phạm vi đã được gắn bảng số đo bởi request khác.');
        }

        // 5. RESPONSE

        const response = {
          id: String(chart.id),
          name: chart.name,
          scopeType: dto.scopeType,
          scopeId: scopeId === undefined ? null : String(scopeId),
          unit: chart.unit,
          ...(chart.instructions != null ? { instructions: chart.instructions } : {}),
          rows: normalizedRows,
          version: chart.version,
        };

        return {
          statusCode: 201,
          data: response as Prisma.JsonObject,
        };
      },

      requestHash,
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('Dữ liệu bảng số đo đã tồn tại.');
    }

    throw error;
  }
}
