
import { ConflictException } from '@nestjs/common';
import { DeliveryStatus, Prisma } from '@prisma/client';

import {
  OrderLifecyclePersistenceService,
} from './order-lifecycle-persistence.service';

import {
  OrderLifecycleReplayService,
} from './order-lifecycle-replay.service';

import {
  buildLifecycleEventIdentity,
} from './order-lifecycle-event.identity';

const evidence = {
  source: 'KIOTVIET',
  verified: true,
  reason: 'Verified cancellation',
} as const;

const identity = buildLifecycleEventIdentity({
  orderId: 1,
  source: 'KIOTVIET',
  sourceEventId: 'KV-CONCURRENT-001',
  operation: 'CANCEL',
});

const requestHash = 'a'.repeat(64);

function barrier() {
  let release!: () => void;

  const ready = new Promise<void>(resolve => {
    release = resolve;
  });

  let arrivals = 0;

  return async () => {
    arrivals += 1;

    if (arrivals === 2) {
      release();
    }

    await ready;
  };
}

function createOrder() {
  return {
    id: 1,
    version: 3,
    status: 'AWAITING_CONFIRMATION',
    deliveryStatus: DeliveryStatus.NOT_SHIPPED,
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    paymentExpiresAt: null,
    deliveredAt: null,
    deliveryUnsuccessfulAt: null,
    cancelReason: null,
    updatedAt: new Date('2026-12-01T09:00:00Z'),
  };
}

describe('M06 lifecycle concurrent update protection', () => {
  const persistence =
    new OrderLifecyclePersistenceService();

  const replay =
    new OrderLifecycleReplayService();

  it('rejects a stale order version before writing', async () => {
    const findUnique = jest.fn()
      .mockResolvedValue(createOrder());

    const updateMany = jest.fn();

    const tx = {
      order: {
        findUnique,
        updateMany,
      },
    } as unknown as Prisma.TransactionClient;

    await expect(
      persistence.cancel(tx, 1, 2, evidence),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('rejects a lost compare-and-swap update', async () => {
    const findUnique = jest.fn()
      .mockResolvedValue(createOrder());

    const updateMany = jest.fn()
      .mockResolvedValue({ count: 0 });

    const tx = {
      order: {
        findUnique,
        updateMany,
      },
    } as unknown as Prisma.TransactionClient;

    await expect(
      persistence.cancel(tx, 1, 3, evidence),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(updateMany).toHaveBeenCalledTimes(1);
  });

  it('allows only one simulated concurrent cancellation', async () => {
    const waitForBoth = barrier();

    let currentVersion = 3;

    const findUnique = jest.fn()
      .mockImplementation(async () => {
        const snapshot = createOrder();

        await waitForBoth();

        return snapshot;
      });

    const updateMany = jest.fn()
      .mockImplementation(
        async (args: {
          where: { version: number };
        }) => {
          if (
            args.where.version !== currentVersion
          ) {
            return { count: 0 };
          }

          currentVersion += 1;

          return { count: 1 };
        },
      );

    const tx = {
      order: {
        findUnique,
        updateMany,
      },
    } as unknown as Prisma.TransactionClient;

    const results = await Promise.allSettled([
      persistence.cancel(tx, 1, 3, evidence),
      persistence.cancel(tx, 1, 3, evidence),
    ]);

    expect(
      results.filter(
        result => result.status === 'fulfilled',
      ),
    ).toHaveLength(1);

    const rejected = results.filter(
      result => result.status === 'rejected',
    );

    expect(rejected).toHaveLength(1);

    expect(rejected[0].reason)
      .toBeInstanceOf(ConflictException);

    expect(currentVersion).toBe(4);

    expect(updateMany).toHaveBeenCalledTimes(2);
  });

  it('allows only one simulated concurrent event claim', async () => {
    const waitForBoth = barrier();

    let claimed = false;

    const findUnique = jest.fn()
      .mockImplementation(async () => {
        await waitForBoth();

        return null;
      });

    const create = jest.fn()
      .mockImplementation(async () => {
        if (claimed) {
          throw new Prisma.PrismaClientKnownRequestError(
            'Duplicate claim',
            {
              code: 'P2002',
              clientVersion: '6.19.3',
            },
          );
        }

        claimed = true;

        return { id: 7n };
      });

    const tx = {
      idempotencyKey: {
        findUnique,
        create,
      },
    } as unknown as Prisma.TransactionClient;

    const results = await Promise.allSettled([
      replay.claim(tx, identity, requestHash),
      replay.claim(tx, identity, requestHash),
    ]);

    const fulfilled = results.filter(
      result => result.status === 'fulfilled',
    );

    const rejected = results.filter(
      result => result.status === 'rejected',
    );

    expect(fulfilled).toHaveLength(1);

    expect(fulfilled[0].value).toEqual({
      kind: 'CLAIMED',
      id: 7n,
    });

    expect(rejected).toHaveLength(1);

    expect(rejected[0].reason)
      .toBeInstanceOf(ConflictException);

    expect(create).toHaveBeenCalledTimes(2);
  });

  it('does not overwrite a completed replay with another hash', async () => {
    const findUnique = jest.fn()
      .mockResolvedValue({
        requestHash,
        state: 'COMPLETED',
        resourceId: '1',
        response: {
          schemaVersion: 1,
          orderId: 1,
          operation: 'CANCEL',
        },
      });

    const create = jest.fn();

    const updateMany = jest.fn();

    const tx = {
      idempotencyKey: {
        findUnique,
        create,
        updateMany,
      },
    } as unknown as Prisma.TransactionClient;

    await expect(
      replay.claim(
        tx,
        identity,
        'b'.repeat(64),
      ),
    ).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(create).not.toHaveBeenCalled();

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('allows only one simulated replay completion', async () => {
    let processing = true;

    const updateMany = jest.fn()
      .mockImplementation(async () => {
        if (!processing) {
          return { count: 0 };
        }

        processing = false;

        return { count: 1 };
      });

    const tx = {
      idempotencyKey: {
        updateMany,
      },
    } as unknown as Prisma.TransactionClient;

    const response = {
      orderId: 1,
      version: 4,
      toStatus: 'CANCELLED',
    };

    const results = await Promise.allSettled([
      replay.complete(
        tx,
        7n,
        identity,
        requestHash,
        response,
      ),
      replay.complete(
        tx,
        7n,
        identity,
        requestHash,
        response,
      ),
    ]);

    expect(
      results.filter(
        result => result.status === 'fulfilled',
      ),
    ).toHaveLength(1);

    const rejected = results.filter(
      result => result.status === 'rejected',
    );

    expect(rejected).toHaveLength(1);

    expect(rejected[0].reason)
      .toBeInstanceOf(ConflictException);

    expect(updateMany).toHaveBeenCalledTimes(2);
  });
});
