import { PrismaService } from '../../../../../src/modules/prisma/prisma.service';
import { IdempotencyService } from '../../../../../src/common/services/idempotency.service';
import { SizeChartsService } from '../../../../../src/modules/products/size-charts/services/size-charts.service';

describe('SizeChartsService product assignment options', () => {
  const prisma = { sizeChart: { findMany: jest.fn(), count: jest.fn() } };
  const service = new SizeChartsService(
    prisma as unknown as PrismaService,
    {} as IdempotencyService,
  );

  beforeEach(() => jest.resetAllMocks());

  it('lists shared and unassigned charts without requiring an exclusive scope', async () => {
    prisma.sizeChart.findMany.mockResolvedValue([
      { id: 1, name: 'Shared chart', products: [{ id: 10 }, { id: 11 }], categories: [{ id: 2 }] },
      { id: 2, name: 'Unassigned chart', products: [], categories: [] },
    ]);
    prisma.sizeChart.count.mockResolvedValue(2);
    await expect(service.listOptions('1', '100')).resolves.toEqual({
      items: [{ id: '1', name: 'Shared chart' }, { id: '2', name: 'Unassigned chart' }],
      pagination: { page: 1, limit: 100, total: 2 },
    });
    expect(prisma.sizeChart.findMany).toHaveBeenCalledWith(expect.objectContaining({
      select: { id: true, name: true },
    }));
  });

  it('paginates options and rejects invalid pagination before querying', async () => {
    prisma.sizeChart.findMany.mockResolvedValue([]);
    prisma.sizeChart.count.mockResolvedValue(0);
    await service.listOptions('2', '5');
    expect(prisma.sizeChart.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 5, take: 5 }));
    prisma.sizeChart.findMany.mockClear();
    await expect(service.listOptions('0', '5')).rejects.toMatchObject({ status: 400 });
    await expect(service.listOptions('1', '101')).rejects.toMatchObject({ status: 400 });
    expect(prisma.sizeChart.findMany).not.toHaveBeenCalled();
  });
});
