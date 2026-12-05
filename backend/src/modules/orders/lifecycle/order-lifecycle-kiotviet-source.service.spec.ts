import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { KiotVietOrderSnapshot } from '../../kiotviet/kiotviet.types';
import { OrderLifecycleKiotVietSourceService } from './order-lifecycle-kiotviet-source.service';

describe('M06 KiotViet source consistency guard', () => {
  const service = new OrderLifecycleKiotVietSourceService();

  function fixture() {
    const snapshot: KiotVietOrderSnapshot = {
      id: 999,
      code: 'DH000999',
      branchId: 1,
      purchaseDate: '2026-12-01T10:00:00Z',
      modifiedDate: '2026-12-01T12:00:00Z',
      status: 1,
      statusValue: 'Confirmed',
      total: 100000,
      totalPayment: 0,
    };

    const link = {
      orderId: 10,
      kiotvietOrderId: '999',
      kiotvietCode: 'DH000999',
      lastKvStatus: 'Pending',
      lastSourceModifiedAt: new Date(
        '2026-12-01T11:00:00Z',
      ) as Date | null,
    };

    const mapping = {
      kiotvietStatus: 'Confirmed',
      isActive: true,
      orderStatus: 'CONFIRMED',
    };

    const mock = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 10 }]),
      kiotvietOrderLink: {
        findUnique: jest.fn().mockResolvedValue(link),
      },
      kiotvietStatusMapping: {
        findFirst: jest.fn().mockResolvedValue(mapping),
      },
    };

    const tx = mock as unknown as Prisma.TransactionClient;

    return {
      snapshot,
      link,
      mapping,
      mock,
      inspect: () => service.inspect(tx, 10, 1, snapshot),
    };
  }

  it('returns a candidate without asserting source authenticity', async () => {
    const f = fixture();

    await expect(f.inspect()).resolves.toEqual({
      orderId: 10,
      sourceOrderId: '999',
      sourceModifiedAt: new Date('2026-12-01T12:00:00Z'),
      sourceStatus: 'Confirmed',
      mappedOrderStatus: 'CONFIRMED',
      outcome: 'CANDIDATE',
      requiresTrustedVerification: true,
    });
  });

  it('locks the order before reading the source link', async () => {
    const f = fixture();
    await f.inspect();

    expect(
      f.mock.$queryRaw.mock.invocationCallOrder[0],
    ).toBeLessThan(
      f.mock.kiotvietOrderLink.findUnique.mock.invocationCallOrder[0],
    );

    expect(
      String(f.mock.$queryRaw.mock.calls[0][0]),
    ).toContain('FOR UPDATE');
  });

  it('rejects a wrong branch', async () => {
    const f = fixture();
    f.snapshot.branchId = 2;

    await expect(f.inspect()).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(f.mock.$queryRaw).not.toHaveBeenCalled();
  });

  it('rejects an unsafe numeric source identity', async () => {
    const f = fixture();
    f.snapshot.id = Number.MAX_SAFE_INTEGER + 1;

    await expect(f.inspect()).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects a wrong source order ID', async () => {
    const f = fixture();
    f.snapshot.id = 998;

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects a wrong source code', async () => {
    const f = fixture();
    f.snapshot.code = 'DH000998';

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects a missing order', async () => {
    const f = fixture();
    f.mock.$queryRaw.mockResolvedValue([]);

    await expect(f.inspect()).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a missing link', async () => {
    const f = fixture();
    f.mock.kiotvietOrderLink.findUnique.mockResolvedValue(null);

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it.each([
    undefined,
    '',
    'invalid',
    '2026-12-01T12:00:00',
    '2026-02-30T12:00:00Z',
  ])('rejects invalid source timestamp %s', async timestamp => {
    const f = fixture();
    f.snapshot.modifiedDate = timestamp;

    await expect(f.inspect()).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects a future source timestamp', async () => {
    const f = fixture();
    f.snapshot.modifiedDate =
      new Date(Date.now() + 60000).toISOString();

    await expect(f.inspect()).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('normalizes a timestamp with an explicit timezone', async () => {
    const f = fixture();
    f.snapshot.modifiedDate = '2026-12-01T19:00:00+07:00';

    const result = await f.inspect();

    expect(result.sourceModifiedAt.toISOString()).toBe(
      '2026-12-01T12:00:00.000Z',
    );
  });

  it('rejects an unmapped source status', async () => {
    const f = fixture();
    f.mock.kiotvietStatusMapping.findFirst.mockResolvedValue(null);

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an inactive mapping', async () => {
    const f = fixture();
    f.mapping.isActive = false;

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an unsupported mapped status', async () => {
    const f = fixture();
    f.mapping.orderStatus = 'UNKNOWN_STATUS';

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects a non-exact mapping match', async () => {
    const f = fixture();
    f.mapping.kiotvietStatus = 'confirmed';

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('detects a stale snapshot', async () => {
    const f = fixture();
    f.snapshot.modifiedDate = '2026-12-01T10:00:00Z';

    const result = await f.inspect();

    expect(result.outcome).toBe('STALE');
  });

  it('detects a duplicate watermark and source status', async () => {
    const f = fixture();
    f.snapshot.modifiedDate = '2026-12-01T11:00:00Z';
    f.link.lastKvStatus = 'Confirmed';

    const result = await f.inspect();

    expect(result.outcome).toBe('DUPLICATE');
    expect(result.requiresTrustedVerification).toBe(true);
  });

  it('rejects conflicting statuses at the same watermark', async () => {
    const f = fixture();
    f.snapshot.modifiedDate = '2026-12-01T11:00:00Z';

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('accepts an initial candidate without a stored watermark', async () => {
    const f = fixture();
    f.link.lastSourceModifiedAt = null;

    const result = await f.inspect();

    expect(result.outcome).toBe('CANDIDATE');
  });

  it('rejects an invalid stored watermark', async () => {
    const f = fixture();
    f.link.lastSourceModifiedAt = new Date(NaN);

    await expect(f.inspect()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('propagates database failures', async () => {
    const f = fixture();
    const failure = new Error('Database unavailable');

    f.mock.kiotvietOrderLink.findUnique.mockRejectedValue(failure);

    await expect(f.inspect()).rejects.toBe(failure);
  });
});
