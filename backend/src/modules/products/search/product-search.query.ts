import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { toPublicProductSearchItem } from '../catalog/mappers/public-product.mapper';
import { buildPublicProductInclude } from '../catalog/public/public-product.query';
import { parseProductSearch } from './product-search.parser';

export async function findSearchPage(
  prisma: PrismaService,
  params: ReturnType<typeof parseProductSearch>,
  userId?: number,
) {
  const {
    sort,
    keyword,
    categoryId,
    minPrice,
    maxPrice,
    minDiscountPercent,
    isNew,
    isBestSeller,
    colorIds,
    sizeCodes,
    skuPrefix,
    inStock,
    skip,
    limit,
  } = params;
  const conditions: Prisma.Sql[] = [Prisma.sql`p.status = 'ACTIVE'`];

  let allWords: Prisma.Sql | undefined;

  if (keyword !== undefined) {
    const words = [...new Set(keyword.trim().split(/\s+/).filter(Boolean))];

    const searchable = (word: string) =>
      word
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/\u0111/g, 'd');
    allWords = Prisma.sql`(
        ${Prisma.join(
          words.map(
            (word) =>
              Prisma.sql`(LOCATE(${word}, p.name) > 0 OR LOCATE(${searchable(word) || word}, p.slug) > 0)`,
          ),
          ' AND ',
        )}
      )`;

    conditions.push(Prisma.sql`(
        LOCATE(${keyword}, p.name) > 0
        OR LOCATE(${keyword}, p.slug) > 0
        OR LOCATE(${keyword}, p.baseCode) > 0
        OR EXISTS (SELECT 1 FROM product_variants v WHERE v.productId = p.id
          AND v.isActive = 1 AND LOCATE(${keyword}, v.sku) > 0)
        OR ${allWords}
      )`);
  }

  if (categoryId !== undefined) {
    conditions.push(Prisma.sql`p.categoryId = ${categoryId}`);
  }

  if (minPrice !== undefined) {
    conditions.push(Prisma.sql`p.price >= ${minPrice}`);
  }

  if (maxPrice !== undefined) {
    conditions.push(Prisma.sql`p.price <= ${maxPrice}`);
  }
  if (minDiscountPercent !== undefined) {
    conditions.push(Prisma.sql`p.discountPercent >= ${minDiscountPercent}`);
  }

  if (isNew !== undefined) {
    conditions.push(Prisma.sql`p.isNew = ${isNew ? 1 : 0}`);
  }

  if (isBestSeller !== undefined) {
    conditions.push(Prisma.sql`p.isBestSeller = ${isBestSeller ? 1 : 0}`);
  }

  // Loc mau, size va ton kho tren CUNG variant
  if (
    colorIds !== undefined ||
    sizeCodes !== undefined ||
    skuPrefix !== undefined ||
    inStock === true
  ) {
    const variantConditions: Prisma.Sql[] = [
      Prisma.sql`v.productId = p.id`,
      Prisma.sql`v.isActive = 1`,
    ];

    if (colorIds !== undefined) {
      variantConditions.push(Prisma.sql`v.colorId IN (${Prisma.join(colorIds)})`);
    }

    if (sizeCodes !== undefined) {
      variantConditions.push(Prisma.sql`v.sizeCode IN (${Prisma.join(sizeCodes)})`);
    }

    if (skuPrefix !== undefined) {
      variantConditions.push(
        Prisma.sql`(${Prisma.join(
          skuPrefix.map((prefix) => Prisma.sql`v.sku LIKE ${`${prefix}%`}`),
          ' OR ',
        )})`,
      );
    }

    if (inStock === true) {
      variantConditions.push(Prisma.sql`i.quantity > 0`, Prisma.sql`i.syncStatus = 'CONFIRMED'`);
    }

    conditions.push(Prisma.sql`
        EXISTS (
          SELECT 1
          FROM product_variants v
          LEFT JOIN inventories i
            ON i.variantId = v.id
          WHERE ${Prisma.join(variantConditions, ' AND ')}
        )
      `);
  }

  // Uu tien tinh trang con hang tren cac SKU
  // phu hop bo loc mau va size hien tai.
  const stockConditions: Prisma.Sql[] = [
    Prisma.sql`sv.productId = p.id`,
    Prisma.sql`sv.isActive = 1`,
    Prisma.sql`si.quantity > 0`,
    Prisma.sql`si.syncStatus = 'CONFIRMED'`,
  ];

  if (colorIds !== undefined) {
    stockConditions.push(Prisma.sql`sv.colorId IN (${Prisma.join(colorIds)})`);
  }

  if (sizeCodes !== undefined) {
    stockConditions.push(Prisma.sql`sv.sizeCode IN (${Prisma.join(sizeCodes)})`);
  }

  const rank =
    keyword !== undefined && allWords
      ? Prisma.sql`
          CASE
            WHEN LOCATE(${keyword}, p.name) > 0 THEN 0
            WHEN ${allWords} THEN 1
            ELSE 2
          END
        `
      : Prisma.sql`CASE WHEN p.id IS NOT NULL THEN 0 ELSE 1 END`;

  const whereSql = Prisma.join(conditions, ' AND ');

  // Dem tren toan bo ket qua da loc
  const countQuery = Prisma.sql`
      SELECT COUNT(*) AS total
      FROM products p
      WHERE ${whereSql}
    `;

  // Sap xep truoc, sau do moi LIMIT/OFFSET
  const ordering = {
    NEWEST: Prisma.sql`p.createdAt DESC, p.id DESC`,
    PRICE_ASC: Prisma.sql`p.price ASC, p.id DESC`,
    PRICE_DESC: Prisma.sql`p.price DESC, p.id DESC`,
    RELEVANCE: Prisma.sql`
        ${rank} ASC,
        CASE
          WHEN EXISTS (
            SELECT 1
            FROM product_variants sv
            JOIN inventories si
              ON si.variantId = sv.id
            WHERE ${Prisma.join(stockConditions, ' AND ')}
          ) THEN 0
          ELSE 1
        END ASC,
        p.createdAt DESC,
        p.id ASC`,
  };
  const idsQuery = Prisma.sql`
      SELECT p.id
      FROM products p
      WHERE ${whereSql}
      ORDER BY ${ordering[sort]}
      LIMIT ${limit}
      OFFSET ${skip}
    `;

  const [countRows, idRows] = await Promise.all([
    prisma.$queryRaw<Array<{ total: bigint | number }>>(countQuery),
    prisma.$queryRaw<Array<{ id: number }>>(idsQuery),
  ]);

  const total = Number(countRows[0]?.total ?? 0);
  const ids = idRows.map((row) => row.id);

  const products =
    ids.length > 0
      ? await prisma.product.findMany({
          where: {
            id: { in: ids },
          },
          include: buildPublicProductInclude(userId),
        })
      : [];

  const byId = new Map(products.map((product) => [product.id, product]));

  const items = ids.flatMap((id) => {
    const product = byId.get(id);
    return product ? [toPublicProductSearchItem(product)] : [];
  });

  return {
    items,
    pagination: {
      page: skip / limit + 1,
      limit,
      total,
    },
  };
}
