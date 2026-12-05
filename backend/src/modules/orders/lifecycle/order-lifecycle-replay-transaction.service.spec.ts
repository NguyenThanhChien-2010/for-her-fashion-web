
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';

import {
  DeliveryStatus,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import {
  OrderLifecycleReplayService,
} from './order-lifecycle-replay.service';

import {
  OrderLifecycleOrchestrationService,
  type LifecycleOrchestrationResult,
} from './order-lifecycle-orchestration.service';

import {
  OrderLifecycleReplayTransactionService,
  type LifecycleReplayCommand,
} from './order-lifecycle-replay-transaction.service';

const now = new Date('2026-12-01T09:00:00Z');

const command: LifecycleReplayCommand = {
  expectedVersion: 3,
  sourceVerified: true,
  request: {
    orderId: 1,
    sourceEventId: 'KV-EVENT-001',
    operation: 'CANCEL',
    reason: 'Verified cancellation',
    disposition: 'VERIFIED_KIOTVIET',
  },
};

function cancellation(): LifecycleOrchestrationResult {
  return {
    transition: {
      changed: true,
      orderId: 1,
      previousVersion: 3,
      version: 4,
      fromStatus: 'AWAITING_CONFIRMATION',
      toStatus: 'CANCELLED',
      deliveryStatus: DeliveryStatus.NOT_SHIPPED,
      reason: 'Verified cancellation',
      historySource: 'KIOTVIET',
      requiresReturnReconciliation: false,
    },
    historyRecorded: true,
    eventsRecorded: 2,
    effects: {
      inventory: 'CANCELLATION_RECONCILIATION_REQUIRED',
      promotion: 'CANCELLATION_REVIEW_REQUIRED',
      payment: 'PAYMENT_REVIEW_REQUIRED',
    },
  };
}

function delivery(
  returned = false,
): LifecycleOrchestrationResult {
  return {
    transition: {
      changed: true,
      orderId: 1,
      previousVersion: 3,
      version: 4,
      fromStatus: 'SHIPPING',
      toStatus: returned
        ? 'DELIVERY_UNSUCCESSFUL'
        : 'SHIPPING',
      deliveryStatus: returned
        ? DeliveryStatus.RETURNED
        : DeliveryStatus.FAILED,
      reason: null,
      historySource: 'KIOTVIET',
      requiresReturnReconciliation: returned,
    },
    historyRecorded: returned,
    eventsRecorded: returned ? 1 : 0,
    effects: {
      inventory: returned
        ? 'RETURN_RECONCILIATION_REQUIRED'
        : 'NONE',
      promotion: 'NONE',
      payment: returned
        ? 'PAYMENT_REVIEW_REQUIRED'
        : 'NONE',
    },
  };
}

describe('M06 lifecycle replay transaction', () => {
  const transaction = jest.fn();

  const claim = jest.fn();
  const complete = jest.fn();

  const cancel = jest.fn();
  const recordDeliveryFailure = jest.fn();
  const finalizeDeliveryReturn = jest.fn();

  const tx = {} as Prisma.TransactionClient;

  const prisma = {
    $transaction: transaction,
  } as unknown as PrismaService;

  const replay = {
    claim,
    complete,
  } as unknown as OrderLifecycleReplayService;

  const orchestration = {
    cancel,
    recordDeliveryFailure,
    finalizeDeliveryReturn,
  } as unknown as OrderLifecycleOrchestrationService;

  const service =
    new OrderLifecycleReplayTransactionService(
      prisma,
      replay,
      orchestration,
    );

  const storedResponse = {
    schemaVersion: 1,
    operation: 'CANCEL',
    ...cancellation().transition,
    historyRecorded: true,
    eventsRecorded: 2,
    effects: cancellation().effects,
  };

  beforeEach(() => {
    jest.resetAllMocks();

    transaction.mockImplementation(
      async (
        operation: (
          client: Prisma.TransactionClient,
        ) => Promise<unknown>,
      ) => operation(tx),
    );

    claim.mockResolvedValue({
      kind: 'CLAIMED',
      id: 7n,
    });

    complete.mockResolvedValue(undefined);

    cancel.mockResolvedValue(cancellation());

    recordDeliveryFailure.mockResolvedValue(
      delivery(),
    );

    finalizeDeliveryReturn.mockResolvedValue(
      delivery(true),
    );
  });

  it('executes a new cancellation event', async () => {
    const result = await service.execute(command);

    expect(result.replayed).toBe(false);

    expect(result.response).toMatchObject({
      schemaVersion: 1,
      orderId: 1,
      version: 4,
      operation: 'CANCEL',
      toStatus: 'CANCELLED',
      eventsRecorded: 2,
    });

    expect(cancel).toHaveBeenCalledWith(
      tx,
      1,
      3,
      {
        source: 'KIOTVIET',
        verified: true,
        reason: 'Verified cancellation',
      },
      'VERIFIED_KIOTVIET',
    );
  });

  it('uses a single ReadCommitted transaction', async () => {
    await service.execute(command);

    expect(transaction).toHaveBeenCalledTimes(1);

    expect(transaction).toHaveBeenCalledWith(
      expect.any(Function),
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5000,
        timeout: 15000,
      },
    );
  });

  it('uses the same transaction for claim and completion', async () => {
    await service.execute(command);

    expect(claim.mock.calls[0][0]).toBe(tx);
    expect(cancel.mock.calls[0][0]).toBe(tx);
    expect(complete.mock.calls[0][0]).toBe(tx);
  });

  it('claims before execution and completes afterwards', async () => {
    await service.execute(command);

    expect(claim.mock.invocationCallOrder[0])
      .toBeLessThan(
        cancel.mock.invocationCallOrder[0],
      );

    expect(cancel.mock.invocationCallOrder[0])
      .toBeLessThan(
        complete.mock.invocationCallOrder[0],
      );
  });

  it('completes using the original identity and hash', async () => {
    const result = await service.execute(command);

    expect(complete).toHaveBeenCalledWith(
      tx,
      7n,
      claim.mock.calls[0][1],
      claim.mock.calls[0][2],
      result.response,
    );
  });

  it('replays a completed event without executing again', async () => {
    claim.mockResolvedValue({
      kind: 'REPLAY',
      response: storedResponse,
    });

    expect(await service.execute(command)).toEqual({
      replayed: true,
      response: storedResponse,
    });

    expect(cancel).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
  });

  it('replays the same event with a newer expected version', async () => {
    claim.mockResolvedValue({
      kind: 'REPLAY',
      response: storedResponse,
    });

    await service.execute({
      ...command,
      expectedVersion: 5,
    });

    expect(cancel).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
  });

  it.each([
    null,
    'invalid',
    [],
    { schemaVersion: 2 },
    { schemaVersion: 1, orderId: 1, operation: 'CANCEL' },
    { ...storedResponse, changed: false },
    { ...storedResponse, version: 99 },
    { ...storedResponse, reason: 'Wrong reason' },
    { ...storedResponse, eventsRecorded: 0 },
    { ...storedResponse, historyRecorded: false },
    { ...storedResponse, effects: { inventory: 'NONE' } },
    { ...storedResponse, deliveryStatus: 'RETURNED' },
    { ...storedResponse, orderId: 2 },
    { ...storedResponse, operation: 'PAYMENT_EXPIRED' },
  ])('rejects invalid stored response %p', async response => {
    claim.mockResolvedValue({
      kind: 'REPLAY',
      response,
    });

    await expect(service.execute(command))
      .rejects.toBeInstanceOf(
        InternalServerErrorException,
      );

    expect(cancel).not.toHaveBeenCalled();
  });

  it('dispatches verified payment expiry', async () => {
    cancel.mockResolvedValue({
      ...cancellation(),
      transition: {
        ...cancellation().transition,
        fromStatus: 'AWAITING_PAYMENT',
        reason: 'Payment expired',
        historySource: 'SYSTEM',
      },
      eventsRecorded: 1,
      effects: {
        inventory: 'LOCAL_RELEASE_ELIGIBLE',
        promotion: 'CANCELLATION_REVIEW_REQUIRED',
        payment: 'NONE',
      },
    });

    await service.execute({
      expectedVersion: 3,
      sourceVerified: true,
      paymentVerified: true,
      evaluatedAt: now,
      request: {
        orderId: 1,
        sourceEventId: 'PAYMENT-001',
        operation: 'PAYMENT_EXPIRED',
        paymentOutcome: 'NOT_COLLECTED',
        disposition: 'VERIFIED_LOCAL_ONLY',
      },
    });

    expect(cancel).toHaveBeenCalledWith(
      tx,
      1,
      3,
      {
        source: 'PAYMENT_EXPIRED',
        verified: true,
        paymentOutcome: 'NOT_COLLECTED',
        now,
      },
      'VERIFIED_LOCAL_ONLY',
    );
  });

  it.each([
    ['DELIVERY_FAILED', 'FAILED'],
    ['DELIVERY_RETURNING', 'RETURNING'],
  ] as const)(
    'dispatches %s',
    async (operation, kind) => {
      const result = delivery();
      recordDeliveryFailure.mockResolvedValueOnce({
        ...result,
        transition: { ...result.transition, deliveryStatus: DeliveryStatus[kind] },
      });
      await service.execute({
        expectedVersion: 3,
        sourceVerified: true,
        request: {
          orderId: 1,
          sourceEventId: 'KV-DELIVERY-001',
          operation,
          occurredAt: now,
        },
      });

      expect(recordDeliveryFailure).toHaveBeenCalledWith(
        tx,
        1,
        3,
        {
          source: 'KIOTVIET',
          verified: true,
          kind,
          occurredAt: now,
        },
      );

      expect(cancel).not.toHaveBeenCalled();
    },
  );

  it('dispatches verified delivery return', async () => {
    await service.execute({
      expectedVersion: 3,
      sourceVerified: true,
      deliveryTerminated: true,
      receiptVerified: true,
      request: {
        orderId: 1,
        sourceEventId: 'KV-RETURN-001',
        operation: 'DELIVERY_RETURN_RECEIVED',
        receiptId: 7,
        sourceDocumentId: 'KV-RETURN-7',
      },
    });

    expect(finalizeDeliveryReturn).toHaveBeenCalledWith(
      tx,
      {
        orderId: 1,
        expectedVersion: 3,
        receiptId: 7,
        sourceDocumentId: 'KV-RETURN-7',
        sourceVerified: true,
        deliveryTerminated: true,
        receiptVerified: true,
      },
    );
  });

  it('rejects unverified source before opening a transaction', async () => {
    await expect(service.execute({
      ...command,
      sourceVerified: false,
    })).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(transaction).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, 2147483648])(
    'rejects invalid expected version %p',
    async expectedVersion => {
      await expect(service.execute({
        ...command,
        expectedVersion,
      })).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects incomplete payment evidence', async () => {
    await expect(service.execute({
      expectedVersion: 3,
      sourceVerified: true,
      request: {
        orderId: 1,
        sourceEventId: 'PAYMENT-001',
        operation: 'PAYMENT_EXPIRED',
        paymentOutcome: 'NOT_COLLECTED',
        disposition: 'VERIFIED_LOCAL_ONLY',
      },
    })).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects incomplete return evidence', async () => {
    await expect(service.execute({
      expectedVersion: 3,
      sourceVerified: true,
      request: {
        orderId: 1,
        sourceEventId: 'KV-RETURN-001',
        operation: 'DELIVERY_RETURN_RECEIVED',
        receiptId: 7,
        sourceDocumentId: 'KV-RETURN-7',
      },
    })).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(transaction).not.toHaveBeenCalled();
  });

  it('propagates replay claim conflict', async () => {
    const error = new ConflictException(
      'Event hash conflict',
    );

    claim.mockRejectedValueOnce(error);

    await expect(service.execute(command))
      .rejects.toBe(error);

    expect(cancel).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
  });

  it('propagates orchestration failure without completing', async () => {
    const error = new Error('Outbox failure');

    cancel.mockRejectedValueOnce(error);

    await expect(service.execute(command))
      .rejects.toBe(error);

    expect(complete).not.toHaveBeenCalled();
  });

  it('propagates completion failure', async () => {
    const error = new Error('Replay completion failed');

    complete.mockRejectedValueOnce(error);

    await expect(service.execute(command))
      .rejects.toBe(error);
  });

  it('rejects a result belonging to another order', async () => {
    const result = cancellation();

    cancel.mockResolvedValueOnce({
      ...result,
      transition: {
        ...result.transition,
        orderId: 2,
      },
    });

    await expect(service.execute(command))
      .rejects.toBeInstanceOf(
        InternalServerErrorException,
      );

    expect(complete).not.toHaveBeenCalled();
  });

  it('rejects an inconsistent result version', async () => {
    const result = cancellation();

    cancel.mockResolvedValueOnce({
      ...result,
      transition: {
        ...result.transition,
        version: 9,
      },
    });

    await expect(service.execute(command))
      .rejects.toBeInstanceOf(
        InternalServerErrorException,
      );

    expect(complete).not.toHaveBeenCalled();
  });

  it('propagates transaction commit failure', async () => {
    const error = new Error('Commit failed');

    transaction.mockImplementationOnce(
      async (
        operation: (
          client: Prisma.TransactionClient,
        ) => Promise<unknown>,
      ) => {
        await operation(tx);
        throw error;
      },
    );

    await expect(service.execute(command))
      .rejects.toBe(error);
  });

  it('does not mutate the command', async () => {
    const frozen = Object.freeze({
      ...command,
      request: Object.freeze({
        ...command.request,
      }),
    });

    await service.execute(frozen);

    expect(frozen).toEqual(command);
  });
});
