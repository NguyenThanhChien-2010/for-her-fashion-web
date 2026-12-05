
import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';

import {
  OrderLifecycleReplayService,
} from './order-lifecycle-replay.service';

import {
  buildLifecycleEventIdentity,
} from './order-lifecycle-event.identity';

const identity = buildLifecycleEventIdentity({
  orderId: 1,
  source: 'KIOTVIET',
  sourceEventId: 'KV-EVENT-001',
  operation: 'CANCEL',
});

const requestHash = 'a'.repeat(64);

const response = {
  orderId: 1,
  version: 4,
  status: 'CANCELLED',
};

function existing(
  overrides: Record<string, unknown> = {},
) {
  return {
    id: 7n,
    subjectKey: identity.subjectKey,
    scope: identity.scope,
    key: identity.key,
    requestHash,
    resourceId: identity.subjectKey,
    state: 'COMPLETED',
    response,
    expiresAt: new Date(
      '9999-12-31T00:00:00.000Z',
    ),
    ...overrides,
  };
}

describe('M06 lifecycle replay persistence', () => {
  const findUnique = jest.fn();
  const create = jest.fn();
  const updateMany = jest.fn();
  const deleteMany = jest.fn();

  const tx = {
    idempotencyKey: {
      findUnique,
      create,
      updateMany,
      deleteMany,
    },
  } as unknown as Prisma.TransactionClient;

  const service =
    new OrderLifecycleReplayService();

  beforeEach(() => {
    jest.resetAllMocks();

    findUnique.mockResolvedValue(null);

    create.mockResolvedValue({
      id: 7n,
    });

    updateMany.mockResolvedValue({
      count: 1,
    });
  });

  function claim() {
    return service.claim(
      tx,
      identity,
      requestHash,
    );
  }

  function complete() {
    return service.complete(
      tx,
      7n,
      identity,
      requestHash,
      response,
    );
  }

  it('claims a new lifecycle event', async () => {
    expect(await claim()).toEqual({
      kind: 'CLAIMED',
      id: 7n,
    });

    expect(findUnique).toHaveBeenCalledWith({
      where: {
        subjectKey_scope_key: {
          subjectKey: identity.subjectKey,
          scope: identity.scope,
          key: identity.key,
        },
      },
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        subjectKey: identity.subjectKey,
        scope: identity.scope,
        key: identity.key,
        requestHash,
        state: 'PROCESSING',
        resourceId: identity.subjectKey,
        expiresAt: new Date(
          '9999-12-31T00:00:00.000Z',
        ),
      },
      select: {
        id: true,
      },
    });
  });

  it('replays an existing completed event', async () => {
    findUnique.mockResolvedValue(
      existing(),
    );

    expect(await claim()).toEqual({
      kind: 'REPLAY',
      response,
    });

    expect(create).not.toHaveBeenCalled();

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('replays completed records even when expiry is historical', async () => {
    findUnique.mockResolvedValue(
      existing({
        expiresAt: new Date(
          '2020-01-01T00:00:00Z',
        ),
      }),
    );

    expect(await claim()).toEqual({
      kind: 'REPLAY',
      response,
    });

    expect(deleteMany).not.toHaveBeenCalled();

    expect(create).not.toHaveBeenCalled();
  });

  it('rejects a reused event identity with different content', async () => {
    findUnique.mockResolvedValue(
      existing({
        requestHash: 'b'.repeat(64),
      }),
    );

    await expect(claim())
      .rejects.toBeInstanceOf(ConflictException);

    expect(create).not.toHaveBeenCalled();
  });

  it('rejects an existing record without a request hash', async () => {
    findUnique.mockResolvedValue(
      existing({
        requestHash: null,
      }),
    );

    await expect(claim())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it.each([
    'PROCESSING',
    'FAILED',
    'UNKNOWN',
  ])('rejects incomplete state %s', async state => {
    findUnique.mockResolvedValue(
      existing({ state }),
    );

    await expect(claim())
      .rejects.toBeInstanceOf(ConflictException);

    expect(create).not.toHaveBeenCalled();
  });

  it('rejects completed records without response', async () => {
    findUnique.mockResolvedValue(
      existing({
        response: null,
      }),
    );

    await expect(claim())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects records belonging to another resource', async () => {
    findUnique.mockResolvedValue(
      existing({
        resourceId: '2',
      }),
    );

    await expect(claim())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('maps duplicate claims to conflict', async () => {
    const error =
      new Prisma.PrismaClientKnownRequestError(
        'Duplicate claim',
        {
          code: 'P2002',
          clientVersion: '6.19.3',
        },
      );

    create.mockRejectedValueOnce(error);

    await expect(claim())
      .rejects.toBeInstanceOf(ConflictException);

    expect(create).toHaveBeenCalledTimes(1);
  });

  it('propagates unexpected claim errors', async () => {
    const error = new Error('Database failure');

    create.mockRejectedValueOnce(error);

    await expect(claim()).rejects.toBe(error);
  });

  it('propagates replay lookup failure', async () => {
    const error = new Error('Lookup failure');

    findUnique.mockRejectedValueOnce(error);

    await expect(claim()).rejects.toBe(error);

    expect(create).not.toHaveBeenCalled();
  });

  it('never deletes lifecycle replay records', async () => {
    await claim();

    expect(deleteMany).not.toHaveBeenCalled();
  });

  it('completes the exact claimed record', async () => {
    await complete();

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 7n,
        subjectKey: identity.subjectKey,
        scope: identity.scope,
        key: identity.key,
        requestHash,
        resourceId: identity.subjectKey,
        state: 'PROCESSING',
      },
      data: {
        state: 'COMPLETED',
        response,
      },
    });
  });

  it.each([0, 2])(
    'rejects unexpected completion count %p',
    async count => {
      updateMany.mockResolvedValueOnce({
        count,
      });

      await expect(complete())
        .rejects.toBeInstanceOf(
          ConflictException,
        );
    },
  );

  it('propagates completion write failure', async () => {
    const error = new Error('Completion failure');

    updateMany.mockRejectedValueOnce(error);

    await expect(complete()).rejects.toBe(error);
  });

  it.each([
    { scope: 'orders.create' },
    { subjectKey: '0' },
    { subjectKey: '2147483648' },
    { subjectKey: '01' },
    { key: 'invalid' },
  ])('rejects invalid replay identity %j', async overrides => {
    await expect(service.claim(
      tx,
      {
        ...identity,
        ...overrides,
      },
      requestHash,
    )).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(findUnique).not.toHaveBeenCalled();
  });

  it('rejects invalid request hash before lookup', async () => {
    await expect(service.claim(
      tx,
      identity,
      'invalid',
    )).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(findUnique).not.toHaveBeenCalled();
  });

  it('rejects invalid claim ID before completing', async () => {
    await expect(service.complete(
      tx,
      0n,
      identity,
      requestHash,
      response,
    )).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('does not mutate the supplied identity', async () => {
    const frozen = Object.freeze({
      ...identity,
    });

    await service.claim(
      tx,
      frozen,
      requestHash,
    );

    expect(frozen).toEqual(identity);
  });
});
