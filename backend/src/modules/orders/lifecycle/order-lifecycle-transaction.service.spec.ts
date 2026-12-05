
import { ConflictException } from '@nestjs/common';

import {
  DeliveryStatus,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import type {
  FinalizeDeliveryReturnCommand,
} from './order-delivery-return.service';

import {
  OrderLifecycleOrchestrationService,
  type LifecycleOrchestrationResult,
} from './order-lifecycle-orchestration.service';

import {
  OrderLifecycleTransactionService,
} from './order-lifecycle-transaction.service';

const now = new Date('2026-12-01T09:00:00Z');

const kiot = {
  source: 'KIOTVIET',
  verified: true,
  reason: 'Verified cancellation',
} as const;

const expired = {
  source: 'PAYMENT_EXPIRED',
  verified: true,
  paymentOutcome: 'NOT_COLLECTED',
  now,
} as const;

const failed = {
  source: 'KIOTVIET',
  verified: true,
  kind: 'FAILED',
  occurredAt: now,
} as const;

const command: FinalizeDeliveryReturnCommand = {
  orderId: 1,
  expectedVersion: 3,
  receiptId: 7,
  sourceDocumentId: 'KV-RETURN-7',
  sourceVerified: true,
  deliveryTerminated: true,
  receiptVerified: true,
};

function result(): LifecycleOrchestrationResult {
  return {
    transition: {
      changed: true,
      orderId: 1,
      previousVersion: 3,
      version: 4,
      fromStatus: 'AWAITING_CONFIRMATION',
      toStatus: 'CANCELLED',
      deliveryStatus: DeliveryStatus.NOT_SHIPPED,
      reason: kiot.reason,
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

describe('M06 lifecycle transaction owner', () => {
  const transaction = jest.fn();

  const cancel = jest.fn();
  const recordDeliveryFailure = jest.fn();
  const finalizeDeliveryReturn = jest.fn();

  const tx = {} as Prisma.TransactionClient;

  const prisma = {
    $transaction: transaction,
  } as unknown as PrismaService;

  const orchestration = {
    cancel,
    recordDeliveryFailure,
    finalizeDeliveryReturn,
  } as unknown as OrderLifecycleOrchestrationService;

  const service = new OrderLifecycleTransactionService(
    prisma,
    orchestration,
  );

  beforeEach(() => {
    jest.resetAllMocks();

    transaction.mockImplementation(
      async (
        operation: (
          client: Prisma.TransactionClient,
        ) => Promise<LifecycleOrchestrationResult>,
      ) => operation(tx),
    );

    cancel.mockResolvedValue(result());

    recordDeliveryFailure.mockResolvedValue(result());

    finalizeDeliveryReturn.mockResolvedValue(result());
  });

  function cancelOrder() {
    return service.cancel(
      1,
      3,
      kiot,
      'VERIFIED_KIOTVIET',
    );
  }

  it('opens one ReadCommitted transaction for cancellation', async () => {
    expect(await cancelOrder()).toEqual(result());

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

    expect(cancel).toHaveBeenCalledWith(
      tx,
      1,
      3,
      kiot,
      'VERIFIED_KIOTVIET',
    );
  });

  it('forwards payment expiry evidence unchanged', async () => {
    await service.cancel(
      1,
      3,
      expired,
      'VERIFIED_LOCAL_ONLY',
    );

    expect(transaction).toHaveBeenCalledTimes(1);

    expect(cancel).toHaveBeenCalledWith(
      tx,
      1,
      3,
      expired,
      'VERIFIED_LOCAL_ONLY',
    );
  });

  it('opens one transaction for delivery failure', async () => {
    expect(await service.recordDeliveryFailure(
      1,
      3,
      failed,
    )).toEqual(result());

    expect(transaction).toHaveBeenCalledTimes(1);

    expect(
      recordDeliveryFailure,
    ).toHaveBeenCalledWith(
      tx,
      1,
      3,
      failed,
    );

    expect(cancel).not.toHaveBeenCalled();
  });

  it('opens one transaction for delivery return finalization', async () => {
    expect(
      await service.finalizeDeliveryReturn(command),
    ).toEqual(result());

    expect(transaction).toHaveBeenCalledTimes(1);

    expect(
      finalizeDeliveryReturn,
    ).toHaveBeenCalledWith(
      tx,
      command,
    );
  });

  it('propagates cancellation conflict without retrying', async () => {
    const failure = new ConflictException(
      'Order version changed.',
    );

    cancel.mockRejectedValueOnce(failure);

    await expect(cancelOrder()).rejects.toBe(failure);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('propagates history failure outside the transaction', async () => {
    const failure = new Error('History write failure');

    cancel.mockRejectedValueOnce(failure);

    await expect(cancelOrder()).rejects.toBe(failure);

    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('propagates outbox failure outside the transaction', async () => {
    const failure = new Error('Outbox write failure');

    cancel.mockRejectedValueOnce(failure);

    await expect(cancelOrder()).rejects.toBe(failure);

    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('propagates delivery failure errors', async () => {
    const failure = new Error(
      'Delivery persistence failed',
    );

    recordDeliveryFailure.mockRejectedValueOnce(
      failure,
    );

    await expect(service.recordDeliveryFailure(
      1,
      3,
      failed,
    )).rejects.toBe(failure);

    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('propagates return finalization errors', async () => {
    const failure = new Error(
      'Return finalization failed',
    );

    finalizeDeliveryReturn.mockRejectedValueOnce(
      failure,
    );

    await expect(
      service.finalizeDeliveryReturn(command),
    ).rejects.toBe(failure);

    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('does not execute orchestration if transaction cannot start', async () => {
    const failure = new Error(
      'Transaction connection unavailable',
    );

    transaction.mockRejectedValueOnce(failure);

    await expect(cancelOrder()).rejects.toBe(failure);

    expect(cancel).not.toHaveBeenCalled();
  });

  it('does not report success when commit fails', async () => {
    const failure = new Error(
      'Transaction commit failed',
    );

    transaction.mockImplementationOnce(
      async (
        operation: (
          client: Prisma.TransactionClient,
        ) => Promise<LifecycleOrchestrationResult>,
      ) => {
        await operation(tx);
        throw failure;
      },
    );

    await expect(cancelOrder()).rejects.toBe(failure);

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('does not mutate the return command', async () => {
    const frozen = Object.freeze({
      ...command,
    });

    await service.finalizeDeliveryReturn(frozen);

    expect(frozen).toEqual(command);
  });
});
