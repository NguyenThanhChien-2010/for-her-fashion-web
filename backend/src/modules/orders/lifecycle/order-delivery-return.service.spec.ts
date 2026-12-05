
import {
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';

import {
  DeliveryStatus,
  type Prisma,
} from '@prisma/client';

import {
  OrderDeliveryReceiptService,
  type DeliveryReceiptVerification,
} from './order-delivery-receipt.service';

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

const receivedAt = new Date('2026-12-01T09:00:00Z');

const command: FinalizeDeliveryReturnCommand = {
  orderId: 1,
  expectedVersion: 3,
  receiptId: 7,
  sourceDocumentId: 'KV-RETURN-7',
  sourceVerified: true,
  deliveryTerminated: true,
  receiptVerified: true,
};

function receipt(
  overrides: Partial<DeliveryReceiptVerification> = {},
): DeliveryReceiptVerification {
  return {
    orderId: 1,
    receiptId: 7,
    sourceDocumentId: 'KV-RETURN-7',
    receivedAt,
    receivedQuantity: 2,
    resalableQuantity: 1,
    ...overrides,
  };
}

function transition(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return {
    changed: true,
    orderId: 1,
    previousVersion: 3,
    version: 4,
    fromStatus: 'SHIPPING',
    toStatus: 'DELIVERY_UNSUCCESSFUL',
    deliveryStatus: DeliveryStatus.RETURNED,
    reason: null,
    historySource: 'KIOTVIET',
    requiresReturnReconciliation: true,
    ...overrides,
  };
}

describe('M06 delivery return integration', () => {
  const validate = jest.fn();
  const recordDeliveryFailure = jest.fn();
  const record = jest.fn();

  const receipts = {
    validate,
  } as unknown as OrderDeliveryReceiptService;

  const persistence = {
    recordDeliveryFailure,
  } as unknown as OrderLifecyclePersistenceService;

  const history = {
    record,
  } as unknown as OrderLifecycleHistoryService;

  const service = new OrderDeliveryReturnService(
    receipts,
    persistence,
    history,
  );

  const tx = {} as Prisma.TransactionClient;

  beforeEach(() => {
    jest.resetAllMocks();

    validate.mockResolvedValue(receipt());

    recordDeliveryFailure.mockResolvedValue(
      transition(),
    );

    record.mockResolvedValue(true);
  });

  it('validates receipt, persists status and records history', async () => {
    expect(
      await service.finalize(tx, command),
    ).toEqual({
      transition: transition(),
      receipt: receipt(),
      historyRecorded: true,
    });

    expect(validate).toHaveBeenCalledWith(
      tx,
      1,
      7,
      'KV-RETURN-7',
    );

    expect(recordDeliveryFailure).toHaveBeenCalledWith(
      tx,
      1,
      3,
      {
        source: 'KIOTVIET',
        verified: true,
        kind: 'RETURN_RECEIVED',
        deliveryTerminated: true,
        receiptVerified: true,
        occurredAt: receivedAt,
      },
    );

    expect(record).toHaveBeenCalledWith(
      tx,
      transition(),
    );
  });

  it('uses the same transaction for all three services', async () => {
    await service.finalize(tx, command);

    expect(validate).toHaveBeenCalledTimes(1);
    expect(recordDeliveryFailure).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(1);

    expect(validate.mock.calls[0][0]).toBe(tx);

    expect(
      recordDeliveryFailure.mock.calls[0][0],
    ).toBe(tx);

    expect(record.mock.calls[0][0]).toBe(tx);
  });

  it('executes validation before persistence and history', async () => {
    await service.finalize(tx, command);

    expect(
      validate.mock.invocationCallOrder[0],
    ).toBeLessThan(
      recordDeliveryFailure.mock.invocationCallOrder[0],
    );

    expect(
      recordDeliveryFailure.mock.invocationCallOrder[0],
    ).toBeLessThan(
      record.mock.invocationCallOrder[0],
    );
  });

  it.each([
    { sourceVerified: false },
    { deliveryTerminated: false },
    { receiptVerified: false },
  ])('rejects unverified return evidence %j', async overrides => {
    await expect(
      service.finalize(tx, {
        ...command,
        ...overrides,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(validate).not.toHaveBeenCalled();
    expect(recordDeliveryFailure).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it.each([
    { orderId: 2 },
    { receiptId: 8 },
    { sourceDocumentId: 'OTHER-DOCUMENT' },
  ])('rejects a mismatched validated receipt %j', async overrides => {
    validate.mockResolvedValue(receipt(overrides));

    await expect(
      service.finalize(tx, command),
    ).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );

    expect(recordDeliveryFailure).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('supports received goods that are not resalable', async () => {
    validate.mockResolvedValue(receipt({
      resalableQuantity: 0,
    }));

    const result = await service.finalize(
      tx,
      command,
    );

    expect(result.receipt.resalableQuantity).toBe(0);

    expect(
      result.transition.requiresReturnReconciliation,
    ).toBe(true);
  });

  it.each([
    { changed: false },
    { orderId: 2 },
    { previousVersion: 2 },
    { version: 5 },
    { fromStatus: 'DELIVERED' },
    { toStatus: 'CANCELLED' },
    { deliveryStatus: DeliveryStatus.FAILED },
    { historySource: 'SYSTEM' as const },
    { reason: 'Unexpected reason' },
    { requiresReturnReconciliation: false },
  ])('rejects an inconsistent transition %j', async overrides => {
    recordDeliveryFailure.mockResolvedValue(
      transition(overrides),
    );

    await expect(
      service.finalize(tx, command),
    ).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );

    expect(record).not.toHaveBeenCalled();
  });

  it('rejects a missing history write', async () => {
    record.mockResolvedValue(false);

    await expect(
      service.finalize(tx, command),
    ).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });

  it('propagates receipt validation failure', async () => {
    const failure = new Error('Invalid receipt');

    validate.mockRejectedValueOnce(failure);

    await expect(
      service.finalize(tx, command),
    ).rejects.toBe(failure);

    expect(recordDeliveryFailure).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('propagates persistence conflict to the transaction owner', async () => {
    const failure = new ConflictException(
      'Order version changed.',
    );

    recordDeliveryFailure.mockRejectedValueOnce(failure);

    await expect(
      service.finalize(tx, command),
    ).rejects.toBe(failure);

    expect(record).not.toHaveBeenCalled();
  });

  it('propagates history failure to the transaction owner', async () => {
    const failure = new Error('History write failed');

    record.mockRejectedValueOnce(failure);

    await expect(
      service.finalize(tx, command),
    ).rejects.toBe(failure);
  });

  it('does not mutate the command', async () => {
    const frozen = Object.freeze({
      ...command,
    });

    await service.finalize(tx, frozen);

    expect(frozen).toEqual(command);
  });
});
