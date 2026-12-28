import { KiotVietApiError } from '../../../../src/modules/kiotviet/client/kiotviet-api.error';
import { CustomerRemovalService } from '../../../../src/modules/kiotviet/sync/customer-removal.service';

function setup() {
  const get = jest.fn();
  const findMany = jest.fn().mockResolvedValue([
    { id: 9, version: 2, sourceCustomerId: '44', sourceCustomerCode: 'KHWEB123' },
  ]);
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const audit = jest.fn();
  const db = {
    memberProfile: {
      findFirst: jest.fn().mockResolvedValue({ sourceLastSyncedAt: new Date() }),
      findMany, updateMany,
    },
    auditLog: { create: audit },
    $transaction: (fn: (tx: unknown) => unknown) => fn(db),
  };
  return { get, findFirst: db.memberProfile.findFirst, findMany, updateMany, audit, service: new CustomerRemovalService(db as never, { get } as never) };
}

describe('Customer removal detection', () => {
  it.each([true, false])('requires explicit missing-record evidence on an empty feed (%s)', async missing => {
    const d = setup();
    d.findFirst.mockResolvedValue({ id: 9, sourceLastSyncedAt: new Date(), sourceCustomerId: '44', sourceCustomerCode: 'KHWEB123' });
    d.get.mockResolvedValueOnce({ total: 0, data: [] })
      .mockRejectedValueOnce(new KiotVietApiError('error', 420, false, false, missing))
      .mockResolvedValueOnce({ total: 0, data: [] });
    await d.service.checkRemoved();
    expect(d.updateMany).toHaveBeenCalledTimes(missing ? 1 : 0);
  });

  it('unlinks only an explicitly deleted ID after reading all pages', async () => {
    const d = setup();
    d.get.mockResolvedValueOnce({ removedIds: [44], total: 2, data: [{ id: 12 }] })
      .mockResolvedValueOnce({ removedIds: [44], total: 2, data: [{ id: 13 }] });
    await d.service.checkRemoved();
    expect(d.get).toHaveBeenLastCalledWith('/customers', expect.objectContaining({ currentItem: 1, includeRemoveIds: true }));
    expect(d.findMany.mock.calls[0][0].where.sourceCustomerId).toEqual({ in: ['44'] });
    expect(d.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ sourceCustomerId: '44', version: 2, sourceSyncStatus: 'CONFIRMED' }),
      data: { customerSyncIssue: 'REMOTE_DELETED', sourceSyncStatus: 'NEEDS_RECONCILIATION',
        sourceCustomerId: null, customerSyncDueAt: null, sourceEmailVerifiedAt: null, version: { increment: 1 } },
    });
    expect(d.audit).toHaveBeenCalledTimes(1);
  });

  it.each([
    { removedIds: [], total: 0, data: [] },
    { removedIds: [], total: 1, data: [{ id: 44, isActive: false }] },
    { removedIds: [44], total: 1, data: [{ id: 44 }] },
    { removedIds: [44], total: 1, data: [] },
    { total: 0, data: [] },
  ])('ignores absent, inactive or ambiguous results %#', async response => {
    const d = setup();
    d.get.mockResolvedValue(response);
    await d.service.checkRemoved();
    expect(d.updateMany).not.toHaveBeenCalled();
  });

  it('keeps the link and retries from the same checkpoint on an outage', async () => {
    const d = setup();
    d.get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ removedIds: [44], total: 0, data: [] });
    await d.service.checkRemoved();
    expect(d.updateMany).not.toHaveBeenCalled();
    await d.service.checkRemoved();
    expect(d.get.mock.calls[1]).toEqual(d.get.mock.calls[0]);
    expect(d.updateMany).toHaveBeenCalledTimes(1);
  });
});
