
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';

import {
  DeliveryStatus,
  type Prisma,
} from '@prisma/client';

import {
  OrderLifecyclePersistenceService,
  type LifecyclePersistenceResult,
} from './order-lifecycle-persistence.service';

import {
  OrderLifecycleHistoryService,
} from './order-lifecycle-history.service';

import {
  OrderDeliveryReturnService,
  type FinalizeDeliveryReturnCommand,
} from './order-delivery-return.service';

import {
  OrderLifecycleOutboxService,
} from './order-lifecycle-outbox.service';

import {
  OrderLifecycleOrchestrationService,
} from './order-lifecycle-orchestration.service';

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

const received = {
  ...failed,
  kind: 'RETURN_RECEIVED',
  deliveryTerminated: true,
  receiptVerified: true,
} as const;

const returnCommand: FinalizeDeliveryReturnCommand = {
  orderId: 1,
  expectedVersion: 3,
  receiptId: 7,
  sourceDocumentId: 'KV-RETURN-7',
  sourceVerified: true,
  deliveryTerminated: true,
  receiptVerified: true,
};

function cancellation(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return {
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
    ...overrides,
  };
}

function delivery(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return cancellation({
    fromStatus: 'SHIPPING',
    toStatus: 'SHIPPING',
    deliveryStatus: DeliveryStatus.FAILED,
    reason: null,
    ...overrides,
  });
}

function returned(): LifecyclePersistenceResult {
  return delivery({
    toStatus: 'DELIVERY_UNSUCCESSFUL',
    deliveryStatus: DeliveryStatus.RETURNED,
    requiresReturnReconciliation: true,
  });
}

describe('M06 lifecycle orchestration', () => {
  const cancel = jest.fn();
  const recordDeliveryFailure = jest.fn();
  const recordHistory = jest.fn();
  const finalize = jest.fn();
  const recordOutbox = jest.fn();

  const persistence = {
    cancel,
    recordDeliveryFailure,
  } as unknown as OrderLifecyclePersistenceService;

  const history = {
    record: recordHistory,
  } as unknown as OrderLifecycleHistoryService;

  const deliveryReturn = {
    finalize,
  } as unknown as OrderDeliveryReturnService;

  const outbox = {
    record: recordOutbox,
  } as unknown as OrderLifecycleOutboxService;

  const service = new OrderLifecycleOrchestrationService(
    persistence,
    history,
    deliveryReturn,
    outbox,
  );

  const tx = {} as Prisma.TransactionClient;

  beforeEach(() => {
    jest.resetAllMocks();

    cancel.mockResolvedValue(cancellation());

    recordDeliveryFailure.mockResolvedValue(delivery());

    recordHistory.mockResolvedValue(true);

    recordOutbox.mockResolvedValue(2);

    finalize.mockResolvedValue({
      transition: returned(),
      historyRecorded: true,
    });
  });

  function cancelOrder() {
    return service.cancel(
      tx,
      1,
      3,
      kiot,
      'VERIFIED_KIOTVIET',
    );
  }

  it('orchestrates operational cancellation', async () => {
    expect(await cancelOrder()).toEqual({
      transition: cancellation(),
      historyRecorded: true,
      eventsRecorded: 2,
      effects: {
        inventory: 'CANCELLATION_RECONCILIATION_REQUIRED',
        promotion: 'CANCELLATION_REVIEW_REQUIRED',
        payment: 'PAYMENT_REVIEW_REQUIRED',
      },
    });

    expect(cancel).toHaveBeenCalledWith(
      tx,
      1,
      3,
      kiot,
    );

    expect(recordHistory).toHaveBeenCalledWith(
      tx,
      cancellation(),
    );

    expect(recordOutbox).toHaveBeenCalledWith(
      tx,
      cancellation(),
    );
  });

  it('passes the same transaction to every service', async () => {
    await cancelOrder();

    expect(cancel.mock.calls[0][0]).toBe(tx);

    expect(recordHistory.mock.calls[0][0]).toBe(tx);

    expect(recordOutbox.mock.calls[0][0]).toBe(tx);
  });

  it('persists before history and outbox', async () => {
    await cancelOrder();

    expect(cancel.mock.invocationCallOrder[0])
      .toBeLessThan(
        recordHistory.mock.invocationCallOrder[0],
      );

    expect(recordHistory.mock.invocationCallOrder[0])
      .toBeLessThan(
        recordOutbox.mock.invocationCallOrder[0],
      );
  });

  it('handles local payment expiry', async () => {
    cancel.mockResolvedValue(cancellation({
      fromStatus: 'AWAITING_PAYMENT',
      historySource: 'SYSTEM',
      reason: 'Payment expired',
    }));

    recordOutbox.mockResolvedValue(1);

    const result = await service.cancel(
      tx,
      1,
      3,
      expired,
      'VERIFIED_LOCAL_ONLY',
    );

    expect(result.eventsRecorded).toBe(1);

    expect(result.effects.inventory)
      .toBe('LOCAL_RELEASE_ELIGIBLE');

    expect(result.effects.payment).toBe('NONE');
  });

  it('requires reconciliation for uncertain payment expiry', async () => {
    cancel.mockResolvedValue(cancellation({
      fromStatus: 'AWAITING_PAYMENT',
      historySource: 'SYSTEM',
      reason: 'Payment expired',
    }));

    recordOutbox.mockResolvedValue(1);

    const result = await service.cancel(
      tx,
      1,
      3,
      expired,
      'UNKNOWN',
    );

    expect(result.effects.inventory)
      .toBe('CANCELLATION_RECONCILIATION_REQUIRED');
  });

  it('handles delivery-only failure without status events', async () => {
    recordHistory.mockResolvedValue(false);

    recordOutbox.mockResolvedValue(0);

    const result = await service.recordDeliveryFailure(
      tx,
      1,
      3,
      failed,
    );

    expect(result.transition.toStatus).toBe('SHIPPING');

    expect(result.historyRecorded).toBe(false);

    expect(result.eventsRecorded).toBe(0);

    expect(result.effects.inventory).toBe('NONE');
  });

  it('does not produce effects for unchanged delivery', async () => {
    recordDeliveryFailure.mockResolvedValue(
      delivery({
        changed: false,
        version: 3,
      }),
    );

    recordHistory.mockResolvedValue(false);

    recordOutbox.mockResolvedValue(0);

    const result = await service.recordDeliveryFailure(
      tx,
      1,
      3,
      failed,
    );

    expect(result.transition.changed).toBe(false);

    expect(result.effects).toEqual({
      inventory: 'NONE',
      promotion: 'NONE',
      payment: 'NONE',
    });
  });

  it('rejects bypassing the return receipt workflow', async () => {
    await expect(service.recordDeliveryFailure(
      tx,
      1,
      3,
      received,
    )).rejects.toBeInstanceOf(BadRequestException);

    expect(recordDeliveryFailure).not.toHaveBeenCalled();

    expect(recordHistory).not.toHaveBeenCalled();

    expect(recordOutbox).not.toHaveBeenCalled();
  });

  it('finalizes delivery return without duplicate history', async () => {
    recordOutbox.mockResolvedValue(1);

    const result = await service.finalizeDeliveryReturn(
      tx,
      returnCommand,
    );

    expect(finalize).toHaveBeenCalledWith(
      tx,
      returnCommand,
    );

    expect(recordHistory).not.toHaveBeenCalled();

    expect(recordOutbox).toHaveBeenCalledWith(
      tx,
      returned(),
    );

    expect(result.historyRecorded).toBe(true);

    expect(result.eventsRecorded).toBe(1);

    expect(result.effects.inventory)
      .toBe('RETURN_RECONCILIATION_REQUIRED');
  });

  it('rejects missing cancellation history', async () => {
    recordHistory.mockResolvedValue(false);

    await expect(cancelOrder())
      .rejects.toBeInstanceOf(
        InternalServerErrorException,
      );

    expect(recordOutbox).not.toHaveBeenCalled();
  });

  it('rejects unexpected delivery-only history', async () => {
    await expect(service.recordDeliveryFailure(
      tx,
      1,
      3,
      failed,
    )).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );

    expect(recordOutbox).not.toHaveBeenCalled();
  });

  it.each([0, 1, 3])(
    'rejects unexpected outbox event count %p',
    async count => {
      recordOutbox.mockResolvedValue(count);

      await expect(cancelOrder())
        .rejects.toBeInstanceOf(
          InternalServerErrorException,
        );
    },
  );

  it('propagates persistence conflict', async () => {
    const failure = new ConflictException(
      'Order version changed.',
    );

    cancel.mockRejectedValueOnce(failure);

    await expect(cancelOrder()).rejects.toBe(failure);

    expect(recordHistory).not.toHaveBeenCalled();

    expect(recordOutbox).not.toHaveBeenCalled();
  });

  it('propagates history failure', async () => {
    const failure = new Error('History write failed');

    recordHistory.mockRejectedValueOnce(failure);

    await expect(cancelOrder()).rejects.toBe(failure);

    expect(recordOutbox).not.toHaveBeenCalled();
  });

  it('propagates outbox failure to the transaction owner', async () => {
    const failure = new Error('Outbox write failed');

    recordOutbox.mockRejectedValueOnce(failure);

    await expect(cancelOrder()).rejects.toBe(failure);
  });

  it('propagates return receipt failure', async () => {
    const failure = new Error('Return receipt failed');

    finalize.mockRejectedValueOnce(failure);

    await expect(service.finalizeDeliveryReturn(
      tx,
      returnCommand,
    )).rejects.toBe(failure);

    expect(recordOutbox).not.toHaveBeenCalled();
  });
});
