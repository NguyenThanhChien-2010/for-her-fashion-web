import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../../../src/modules/prisma/prisma.service';
import { searchProducts } from '../../../../src/modules/products/search/product-search.service';

describe('Product search', () => {
  const prisma = { $queryRaw: jest.fn() };
  beforeEach(() => {
    prisma.$queryRaw
      .mockReset()
      .mockResolvedValueOnce([{ total: 0n }])
      .mockResolvedValueOnce([]);
  });
  it('LIST: tìm kiếm và loại bỏ khoảng trắng thừa', async () => {
    await searchProducts(prisma as unknown as PrismaService, {
      q: ' áo ',
      sort: 'NEWEST',
    });
    const query = prisma.$queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(query.values).toContain('\u00e1o');
    expect(query.values).toContain('ao');
    expect(query.sql).toContain('p.createdAt DESC, p.id DESC');
  });

  it.each(['PRICE_ASC', 'PRICE_DESC'])(
    'keeps search terms and SKU matching with %s',
    async (sort) => {
      await searchProducts(prisma as unknown as PrismaService, { q: 'dam hoa', sort });
      const sql = prisma.$queryRaw.mock.calls[1][0] as Prisma.Sql;
      expect(sql.values).toEqual(expect.arrayContaining(['dam', 'hoa']));
      expect(sql.sql).toContain('v.sku');
      expect(sql.sql).toContain('p.price ' + sort.split('_')[1]);
    },
  );
});
