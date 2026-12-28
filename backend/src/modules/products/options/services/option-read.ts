import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { parsePageLimit } from './option-validation';

export async function listColors(prisma: PrismaService, page?: string, limit?: string) {
  const pagination = parsePageLimit(page, limit);

  const where: Prisma.ColorWhereInput = {};

  const [items, total] = await Promise.all([
    prisma.color.findMany({
      where,
      skip: pagination.skip,
      take: pagination.limit,
      orderBy: [{ name: Prisma.SortOrder.asc }, { id: Prisma.SortOrder.asc }],
      select: {
        id: true,
        name: true,
        skuSuffix: true,
        hex: true,
        groupId: true,
      },
    }),

    prisma.color.count({ where }),
  ]);

  return {
    items: items.map((color) => ({
      id: String(color.id),
      name: color.name,
      skuSuffix: color.skuSuffix,
      hex: color.hex,
      groupId: String(color.groupId),
    })),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
    },
  };
}

export async function listSizes(prisma: PrismaService, page?: string, limit?: string) {
  const pagination = parsePageLimit(page, limit);

  const where: Prisma.SizeWhereInput = {};

  const [items, total] = await Promise.all([
    prisma.size.findMany({
      where,
      skip: pagination.skip,
      take: pagination.limit,
      orderBy: [{ sortOrder: Prisma.SortOrder.asc }, { code: Prisma.SortOrder.asc }],
      select: {
        code: true,
        name: true,
        skuSuffix: true,
      },
    }),

    prisma.size.count({ where }),
  ]);

  return {
    items: items.map((size) => ({
      code: size.code,
      label: size.name,
      skuSuffix: size.skuSuffix,
    })),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
    },
  };
}
