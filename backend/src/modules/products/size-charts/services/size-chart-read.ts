import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { parseNumber } from './size-chart-validation';
import { badRequest, notFound } from '../../shared/utils/product-errors';

interface ChartResponseSource {
  id: number;
  name: string;
  unit: string;
  instructions?: string | null;
  version: number;
  products: { id: number }[];
  categories: { id: number }[];
  rows: {
    sizeCode: string;
    measurements: Prisma.JsonValue;
  }[];
}

export function toResponse(chart: ChartResponseSource) {
  const productCount = chart.products.length;
  const categoryCount = chart.categories.length;

  const isProduct = categoryCount === 0;

  return {
    id: String(chart.id),
    name: chart.name,
    scopeType: isProduct ? 'PRODUCT' : 'GROUP',
    scopeId:
      productCount + categoryCount === 0
        ? null
        : String(isProduct ? chart.products[0].id : chart.categories[0].id),
    unit: chart.unit,
    ...(chart.instructions != null ? { instructions: chart.instructions } : {}),
    rows: chart.rows.map((row) => ({
      sizeCode: row.sizeCode,
      measurements: row.measurements,
    })),
    version: chart.version,
    ...(productCount + categoryCount > 1 ? { sharedScope: true } : {}),
  };
}

export async function listOptions(prisma: PrismaService, rawPage?: string, rawLimit?: string) {
  const page = parseNumber(rawPage, 'page', 1);
  const limit = parseNumber(rawLimit, 'limit', 20);
  if (limit > 100) throw badRequest('limit không được lớn hơn 100.');
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) throw badRequest('page vượt phạm vi hỗ trợ.');

  // Product assignment only needs chart identity, not an exclusive editing scope.
  const [charts, total] = await Promise.all([
    prisma.sizeChart.findMany({
      skip,
      take: limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: { id: true, name: true },
    }),
    prisma.sizeChart.count(),
  ]);
  return {
    items: charts.map((chart) => ({ id: String(chart.id), name: chart.name })),
    pagination: { page, limit, total },
  };
}

export async function listCharts(prisma: PrismaService, rawPage?: string, rawLimit?: string) {
  const page = parseNumber(rawPage, 'page', 1);
  const limit = parseNumber(rawLimit, 'limit', 20);

  if (limit > 100) {
    throw badRequest('limit không được lớn hơn 100.');
  }

  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip)) {
    throw badRequest('page vượt phạm vi hỗ trợ.');
  }

  const [charts, total] = await Promise.all([
    prisma.sizeChart.findMany({
      skip,
      take: limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      include: {
        rows: {
          orderBy: { sizeCode: 'asc' },
        },
        products: {
          select: { id: true },
        },
        categories: {
          select: { id: true },
        },
      },
    }),
    prisma.sizeChart.count(),
  ]);

  return {
    items: charts.map((chart) => toResponse(chart)),
    pagination: {
      page,
      limit,
      total,
    },
  };
}

export async function getChartById(prisma: PrismaService, rawChartId: string) {
  const chartId = parseNumber(rawChartId, 'chartId', 0);

  const chart = await prisma.sizeChart.findUnique({
    where: { id: chartId },
    include: {
      rows: {
        orderBy: { sizeCode: 'asc' },
      },
      products: {
        select: { id: true },
      },
      categories: {
        select: { id: true },
      },
    },
  });

  if (!chart) {
    throw notFound('Bảng số đo không tồn tại.');
  }

  return toResponse(chart);
}
