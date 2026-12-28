import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { apiErrorPayload, ErrorCode } from '../../../../common/errors/api-error';
import { parseNumber } from './size-chart-validation';
import { badRequest, conflict, notFound } from '../../shared/utils/product-errors';

export async function removeChart(
  prisma: PrismaService,
  rawChartId: string,
  ifMatch?: string,
): Promise<void> {
  const chartId = parseNumber(rawChartId, 'chartId', 0);

  if (chartId > 2147483647) {
    throw badRequest('chartId vượt phạm vi hỗ trợ.');
  }

  if (typeof ifMatch !== 'string' || !/^"[1-9][0-9]*"$/.test(ifMatch)) {
    throw badRequest('Header If-Match là bắt buộc và phải có dạng "4".');
  }

  const expectedVersion = Number(ifMatch.slice(1, -1));
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion > 2147483647) {
    throw badRequest('Version trong If-Match vượt phạm vi hỗ trợ.');
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Khóa bản ghi cha trước khi kiểm tra liên kết. Với MySQL/InnoDB,
      // một giao dịch khác không thể tạo FK tham chiếu mới vào bảng này
      // cho đến khi giao dịch DELETE kết thúc.
      const lockedRows = await tx.$queryRaw<{ id: number }[]>`
        SELECT id
        FROM size_charts
        WHERE id = ${chartId}
        FOR UPDATE
      `;

      if (lockedRows.length === 0) {
        throw notFound('Bảng số đo không tồn tại.');
      }

      const chart = await tx.sizeChart.findUnique({
        where: { id: chartId },
        select: {
          id: true,
          version: true,
          products: { select: { id: true } },
          categories: { select: { id: true } },
        },
      });

      if (!chart) {
        throw notFound('Bảng số đo không tồn tại.');
      }

      if (chart.version !== expectedVersion) {
        throw new ConflictException(
          apiErrorPayload(
            ErrorCode.VERSION_CONFLICT,
            'Version đã thay đổi. Vui lòng tải lại bảng số đo.',
          ),
        );
      }

      if (chart.products.length > 0 || chart.categories.length > 0) {
        throw conflict('Không thể xóa bảng số đo đang liên kết với sản phẩm hoặc danh mục.');
      }

      // Version-conditional delete protects against concurrent PATCH.
      // Related SizeChartRow records use ON DELETE CASCADE.
      const deleted = await tx.sizeChart.deleteMany({
        where: { id: chartId, version: expectedVersion },
      });

      if (deleted.count !== 1) {
        throw new ConflictException(
          apiErrorPayload(
            ErrorCode.VERSION_CONFLICT,
            'Version đã thay đổi. Vui lòng tải lại bảng số đo.',
          ),
        );
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2003') {
        throw conflict('Không thể xóa bảng số đo đang được tham chiếu.');
      }
      if (error.code === 'P2034') {
        throw conflict('Có yêu cầu cập nhật đồng thời. Vui lòng thử lại.');
      }
    }
    throw error;
  }
}
