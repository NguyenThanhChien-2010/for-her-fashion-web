import { PrismaService } from '../../../../src/modules/prisma/prisma.service';
import { AdminInventoryService } from '../../../../src/modules/inventory/admin/admin-inventory.service';

describe('Inventory grouped by product', () => {
  const tx = { product: { findMany: jest.fn() } };
  const prisma = { $transaction: jest.fn() };
  const service = new AdminInventoryService(prisma as unknown as PrismaService);
  const variant = (quantity: number, syncStatus = 'CONFIRMED') => ({
    inventory: { quantity, syncStatus, lastConfirmedAt: new Date('2026-12-15T07:00:00Z') }, pendingEffects: [],
  });
  const product = (id: number, variants: {
    inventory: { quantity: number; syncStatus: string; lastConfirmedAt: Date } | null;
    pendingEffects: { id: number }[];
  }[] = [variant(10), variant(20)]) => ({
    id, name: 'Product ' + id, baseCode: 'AD' + id, images: [{ file: { storageKey: 'photo.png' } }], variants,
  });
  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((fn: (client: typeof tx) => unknown) => fn(tx));
  });
  it('sums all sizes and uses the base SKU and first product image', async () => {
    tx.product.findMany.mockResolvedValue([product(1)]);
    await expect(service.findProducts()).resolves.toMatchObject({
      items: [{ productId: '1', baseCode: 'AD1', imageUrl: '/uploads/photo.png', availableQuantity: 30, syncStatus: 'CONFIRMED' }],
      pagination: { page: 1, limit: 20, total: 1 },
    });
  });
  it('returns additional product codes separately from stock by size', async () => {
    tx.product.findMany.mockResolvedValue([
      { ...product(1), additionalSkus: ['AD2', 'AD3'] },
      { ...product(2), additionalSkus: null },
    ]);
    await expect(service.findProducts({ q: 'ad2' })).resolves.toMatchObject({
      items: [
        { baseCode: 'AD1', additionalSkus: ['AD2', 'AD3'], availableQuantity: 30 },
        { baseCode: 'AD2', additionalSkus: [] },
      ],
    });
    expect(tx.product.findMany.mock.calls[0][0]).toMatchObject({
      select: { additionalSkus: true },
      where: { OR: expect.arrayContaining([{ additionalSkus: { array_contains: ['AD2'] } }]) },
    });
  });
  it('combines category and keyword filters before aggregating stock', async () => {
    tx.product.findMany.mockResolvedValue([]);
    await service.findProducts({ categoryId: '7', q: 'AD' });
    expect(tx.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ categoryId: 7, OR: expect.arrayContaining([{ baseCode: { contains: 'AD' } }]) }),
    }));
  });
  it('paginates products after aggregate stock filtering', async () => {
    tx.product.findMany.mockResolvedValue([product(1, [variant(0)]), product(2), product(3)]);
    await expect(service.findProducts({ stockStatus: 'IN_STOCK', page: '2', limit: '1' })).resolves.toMatchObject({
      items: [{ productId: '3', availableQuantity: 30 }], pagination: { page: 2, limit: 1, total: 2 },
    });
  });
  it('keeps a product pending when even one size is unconfirmed', async () => {
    tx.product.findMany.mockResolvedValue([product(1, [variant(5), {
      inventory: null, pendingEffects: [{ id: 1 }],
    }])]);
    await expect(service.findProducts({ syncStatus: 'PENDING' })).resolves.toMatchObject({
      items: [{ availableQuantity: 5, syncStatus: 'PENDING', pendingEffectCount: 1, lastConfirmedAt: null }],
    });
  });
  it('prioritizes reconciliation errors over pending and confirmed states', async () => {
    tx.product.findMany.mockResolvedValue([product(1, [variant(5), variant(2, 'PENDING'), variant(0, 'NEEDS_RECONCILIATION')])]);
    await expect(service.findProducts()).resolves.toMatchObject({ items: [{ syncStatus: 'NEEDS_RECONCILIATION', availableQuantity: 7 }] });
  });
  it('filters dates inclusively and handles empty results', async () => {
    tx.product.findMany.mockResolvedValue([product(1)]);
    await expect(service.findProducts({ lastConfirmedFrom: '2026-12-15', lastConfirmedTo: '2026-12-15' }))
      .resolves.toMatchObject({ pagination: { total: 1 } });
    await expect(service.findProducts({ lastConfirmedFrom: '2026-12-16' }))
      .resolves.toMatchObject({ items: [], pagination: { total: 0 } });
  });
  it('rejects invalid queries before querying the database', async () => {
    await expect(service.findProducts({ categoryId: '0' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findProducts({ page: '0' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findProducts({ limit: '101' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findProducts({ lastConfirmedFrom: '2026-12-16', lastConfirmedTo: '2026-12-15' })).rejects.toMatchObject({ status: 400 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
