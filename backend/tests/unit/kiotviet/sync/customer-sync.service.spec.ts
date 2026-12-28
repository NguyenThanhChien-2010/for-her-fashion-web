import { Prisma } from '@prisma/client';
import { CustomerSyncService } from '../../../../src/modules/kiotviet/sync/customer-sync.service';
import { KiotVietApiError } from '../../../../src/modules/kiotviet/client/kiotviet-api.error';

const remote = {
  id: 44, code: 'KH44', email: 'a@example.com', contactNumber: '0901234567',
  birthDate: '1999-01-02T00:00:00', totalRevenue: 3500000,
};

function setup(rows: unknown[] = [], overrides = {}) {
  const findFirst = jest.fn().mockResolvedValueOnce({
    id: 10, version: 1, userId: 3, customerSyncAttempts: 0, totalSpent: new Prisma.Decimal(0),
    dateOfBirth: new Date('1999-01-02'),
    user: { id: 3, phone: '+84901234567', email: remote.email, fullName: 'An' }, ...overrides,
  });
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const db = { memberProfile: { findFirst, updateMany }, auditLog: { create: jest.fn() },
    $transaction: (fn: (tx: unknown) => unknown) => fn(db) };
  const get = jest.fn().mockResolvedValue({ total: rows.length, data: rows });
  const post = jest.fn().mockImplementation((_path, data) => ({ ...data, id: 56 }));
  const openingTier = jest.fn().mockResolvedValue(4);
  const service = new CustomerSyncService(db as never, { get, post } as never,
    { get: (key: string) => key === 'KIOT_ENABLED' || 123 } as never, { openingTier } as never);
  return { service, get, post, updateMany, openingTier, result: () => updateMany.mock.calls[1][0].data };
}

describe('KiotViet customer sync', () => {
  it('relinks without resetting previous purchases, points, tier or opening date', async () => {
    const d = setup([], { sourceCustomerCode: 'KHWEB123', sourceLastSyncedAt: new Date(),
      totalSpent: new Prisma.Decimal(15000000), tierId: 2 });
    await d.service.processDue();
    expect(d.post).toHaveBeenCalledTimes(1);
    expect(d.result()).toMatchObject({ sourceCustomerId: '56', sourceSyncStatus: 'CONFIRMED', customerSyncIssue: null });
    for (const key of ['totalSpent', 'points', 'tierId', 'accumulatedTierId', 'openingRevenueAt'])
      expect(d.result()).not.toHaveProperty(key);
    expect(d.openingTier).not.toHaveBeenCalled();
  });

  it('creates once and does not verify self-reported birth or phone', async () => {
    const d = setup();
    await d.service.processDue();
    expect(d.post).toHaveBeenCalledWith('/customers', expect.objectContaining({
      code: expect.stringMatching(/^KHWEB[1-9]\d{3}03$/), contactNumber: '0901234567', name: 'An', email: remote.email, birthDate: remote.birthDate,
    }));
    expect(d.result()).toMatchObject({ sourceCustomerId: '56', sourceEmailVerifiedAt: expect.any(Date),
      dateOfBirthVerifiedAt: null, customerSyncDueAt: null });
    expect(d.result()).not.toHaveProperty('verifiedPhone');
  });

  it('reads back a partial creation response without repeating the POST', async () => {
    const d = setup();
    d.post.mockImplementationOnce((_url, data) => {
      d.get.mockResolvedValueOnce({ total: 1, data: [{ ...data, id: 57, totalRevenue: 0 }] });
      return { id: 57 };
    });
    await d.service.processDue();
    expect(d.post).toHaveBeenCalledTimes(1);
    expect(d.result()).toMatchObject({ sourceCustomerId: '57', dateOfBirthVerifiedAt: null });
  });

  it('imports one matched customer with opening balance and tier', async () => {
    const d = setup([remote]);
    await d.service.processDue();
    expect(d.post).not.toHaveBeenCalled();
    expect(d.result()).toMatchObject({ sourceCustomerId: '44', tierId: 4, dateOfBirthVerifiedAt: expect.any(Date) });
    expect(d.result().totalSpent.toNumber()).toBe(remote.totalRevenue);
  });

  it.each([{ ...remote, code: 'KHWEB123' }, { ...remote, code: 'FHWEB123' }, { ...remote, birthDate: '1990-03-04' }])(
    'does not verify copied or mismatched dates', async row => {
      const d = setup([row]);
      await d.service.processDue();
      expect(d.result().dateOfBirthVerifiedAt).toBeNull();
    });

  it.each([[{ ...remote, email: 'other@example.com' }], [remote, { ...remote, id: 55 }]])(
    'stops on conflicts', async (...rows) => {
      const d = setup(rows);
      await d.service.processDue();
      expect(d.post).not.toHaveBeenCalled();
      expect(d.result().sourceSyncStatus).toBe('NEEDS_RECONCILIATION');
    });

  it('schedules another lookup after an uncertain response', async () => {
    const d = setup();
    d.post.mockRejectedValueOnce(new KiotVietApiError('timeout', undefined, true, true));
    await d.service.processDue();
    expect(d.result()).toMatchObject({ customerSyncDueAt: expect.any(Date), sourceSyncStatus: 'PENDING' });
  });

  it('does not contact KiotViet when another worker claimed the same profile', async () => {
    const d = setup();
    d.updateMany.mockResolvedValueOnce({ count: 0 });
    await d.service.processDue();
    expect(d.get).not.toHaveBeenCalled();
  });
});
