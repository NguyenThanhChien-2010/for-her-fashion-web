import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { SizeChartPatchDto } from '../dto/size-chart-patch.dto';
import {
  parseNumber,
  validateRows,
  normalizeRows,
  validateSizeCodes,
} from './size-chart-validation';
import { toResponse } from './size-chart-read';
import { badRequest, conflict, notFound } from '../../shared/utils/product-errors';

type ScopeType = 'PRODUCT' | 'GROUP';

export async function patchChart(
  prisma: PrismaService,
  rawChartId: string,
  dto: SizeChartPatchDto,
) {
  // ========================================
  // 1. VALIDATE ID, VERSION, PAYLOAD
  // ========================================

  const chartId = parseNumber(rawChartId, 'chartId', 0);

  if (!Number.isSafeInteger(dto.version) || dto.version < 1 || dto.version > 2147483647) {
    throw badRequest('version phải là số nguyên dương.');
  }

  const hasUpdate =
    dto.name !== undefined ||
    dto.scopeType !== undefined ||
    dto.scopeId !== undefined ||
    dto.unit !== undefined ||
    dto.rows !== undefined ||
    dto.instructions !== undefined;

  if (!hasUpdate) {
    throw badRequest('Cần ít nhất một trường cập nhật ngoài version.');
  }

  if (dto.instructions !== undefined && typeof dto.instructions !== 'string') {
    throw badRequest('instructions phải là chuỗi.');
  }

  let name: string | undefined;

  if (dto.name !== undefined) {
    if (typeof dto.name !== 'string') {
      throw badRequest('Tên bảng số đo không hợp lệ.');
    }

    name = dto.name.trim();

    if (!name || name.length > 150) {
      throw badRequest('Tên bảng số đo không hợp lệ.');
    }
  }

  if (dto.unit !== undefined && dto.unit !== 'cm') {
    throw badRequest('Đơn vị hiện hỗ trợ là cm.');
  }

  if (dto.scopeType !== undefined && dto.scopeType !== 'PRODUCT' && dto.scopeType !== 'GROUP') {
    throw badRequest('scopeType không hợp lệ.');
  }

  const requestedScopeId =
    dto.scopeId !== undefined ? parseNumber(dto.scopeId, 'scopeId', 0) : undefined;

  let normalizedRows: ReturnType<typeof normalizeRows> | undefined;

  if (dto.rows !== undefined) {
    validateRows(dto.rows);

    normalizedRows = normalizeRows(dto.rows);
  }

  // ========================================
  // 2. DATABASE TRANSACTION
  // ========================================

  try {
    return await prisma.$transaction(async (tx) => {
      // ==================================
      // 2.1. LẤY BẢNG HIỆN TẠI
      // ==================================

      const current = await tx.sizeChart.findUnique({
        where: { id: chartId },
        include: {
          products: {
            select: { id: true },
          },
          categories: {
            select: { id: true },
          },
        },
      });

      if (!current) {
        throw notFound('Bảng số đo không tồn tại.');
      }

      // ==================================
      // 2.2. KIỂM TRA PHẠM VI HIỆN TẠI
      // ==================================

      const categoryCount = current.categories.length;

      const oldScopeType: ScopeType = categoryCount === 0 ? 'PRODUCT' : 'GROUP';

      const oldScopeId =
        oldScopeType === 'PRODUCT' ? current.products[0]?.id : current.categories[0]?.id;

      const nextScopeType: ScopeType = dto.scopeType ?? oldScopeType;

      // Khi doi PRODUCT <-> GROUP, phai chi ro ID dich.
      // Khong duoc tu dong su dung ID cua loai pham vi cu.
      if (nextScopeType !== oldScopeType && requestedScopeId === undefined) {
        throw badRequest('Khi thay doi scopeType, bat buoc cung cap scopeId.');
      }

      const nextScopeId = requestedScopeId ?? oldScopeId;

      const scopeChanged = nextScopeType !== oldScopeType || nextScopeId !== oldScopeId;

      // ==================================
      // 2.3. KIỂM TRA VERSION + KHÓA CẬP NHẬT
      // ==================================

      // UPDATE có điều kiện trên version.
      // Chỉ một PATCH dùng cùng version
      // được phép cập nhật thành công.

      const updated = await tx.sizeChart.updateMany({
        where: {
          id: chartId,
          version: dto.version,
        },
        data: {
          ...(name !== undefined ? { name } : {}),

          ...(dto.unit !== undefined ? { unit: dto.unit } : {}),

          ...(dto.instructions !== undefined ? { instructions: dto.instructions } : {}),

          version: {
            increment: 1,
          },
        },
      });

      if (updated.count !== 1) {
        throw conflict('Version đã thay đổi. Vui lòng tải lại bảng số đo.');
      }

      // ==================================
      // 2.4. KIỂM TRA SIZE MỚI
      // ==================================

      if (dto.rows !== undefined) {
        await validateSizeCodes(tx, dto.rows);
      }

      // ==================================
      // 2.5. THAY THẾ DÒNG SỐ ĐO
      // ==================================

      if (normalizedRows !== undefined) {
        await tx.sizeChartRow.deleteMany({
          where: {
            chartId,
          },
        });

        await tx.sizeChartRow.createMany({
          data: normalizedRows.map((row) => ({
            chartId,
            sizeCode: row.sizeCode,
            measurements: row.measurements as Prisma.InputJsonObject,
          })),
        });
      }

      // ==================================
      // 2.6. THAY ĐỔI PHẠM VI NẾU CẦN
      // ==================================

      if (scopeChanged) {
        // Tháo liên kết cũ trong transaction.

        if (oldScopeId !== undefined && oldScopeType === 'PRODUCT') {
          const released = await tx.product.updateMany({
            where: {
              id: oldScopeId,
              sizeChartId: chartId,
            },
            data: {
              sizeChartId: null,
            },
          });

          if (released.count !== 1) {
            throw conflict('Liên kết sản phẩm đã thay đổi.');
          }
        } else if (oldScopeId !== undefined) {
          const released = await tx.category.updateMany({
            where: {
              id: oldScopeId,
              sizeChartId: chartId,
            },
            data: {
              sizeChartId: null,
            },
          });

          if (released.count !== 1) {
            throw conflict('Liên kết danh mục đã thay đổi.');
          }
        }

        // Gắn phạm vi mới.
        // Chỉ gắn khi chưa có bảng số đo.

        if (nextScopeType === 'PRODUCT') {
          const target = await tx.product.findUnique({
            where: {
              id: nextScopeId,
            },
            select: {
              id: true,
              sizeChartId: true,
            },
          });

          if (!target) {
            throw notFound('Sản phẩm đích không tồn tại.');
          }

          if (target.sizeChartId !== null && target.sizeChartId !== chartId) {
            throw conflict('Sản phẩm đích đã có bảng số đo.');
          }

          const assigned = await tx.product.updateMany({
            where: {
              id: nextScopeId,
              OR: [{ sizeChartId: null }, { sizeChartId: chartId }],
            },
            data: {
              sizeChartId: chartId,
            },
          });

          if (assigned.count !== 1) {
            throw conflict('Sản phẩm đích vừa được gắn bảng số đo.');
          }
        } else {
          const target = await tx.category.findUnique({
            where: {
              id: nextScopeId,
            },
            select: {
              id: true,
              sizeChartId: true,
            },
          });

          if (!target) {
            throw notFound('Danh mục đích không tồn tại.');
          }

          if (target.sizeChartId !== null && target.sizeChartId !== chartId) {
            throw conflict('Danh mục đích đã có bảng số đo.');
          }

          const assigned = await tx.category.updateMany({
            where: {
              id: nextScopeId,
              OR: [{ sizeChartId: null }, { sizeChartId: chartId }],
            },
            data: {
              sizeChartId: chartId,
            },
          });

          if (assigned.count !== 1) {
            throw conflict('Danh mục đích vừa được gắn bảng số đo.');
          }
        }
      }

      // ==================================
      // 2.7. ĐỌC LẠI BẢNG SAU CẬP NHẬT
      // ==================================

      const finalChart = await tx.sizeChart.findUnique({
        where: {
          id: chartId,
        },
        include: {
          rows: {
            orderBy: {
              sizeCode: 'asc',
            },
          },
          products: {
            select: { id: true },
          },
          categories: {
            select: { id: true },
          },
        },
      });

      if (!finalChart) {
        throw notFound('Bảng số đo không còn tồn tại.');
      }

      return toResponse(finalChart);
    });
  } catch (error) {
    // ====================================
    // DATABASE CONFLICT HANDLING
    // ====================================

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw conflict('Dữ liệu bảng số đo bị trùng.');
      }

      if (error.code === 'P2034') {
        throw conflict('Có yêu cầu cập nhật đồng thời. Vui lòng thử lại với version mới.');
      }
    }

    throw error;
  }
}
