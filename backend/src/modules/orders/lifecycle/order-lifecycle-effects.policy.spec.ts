
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';

import { DeliveryStatus } from '@prisma/client';

import type {
  LifecyclePersistenceResult,
} from './order-lifecycle-persistence.service';

import {
  evaluateLifecycleEffects,
  type InventorySourceDisposition,
} from './order-lifecycle-effects.policy';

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
    reason: 'Verified cancellation',
    historySource: 'KIOTVIET',
    requiresReturnReconciliation: false,
    ...overrides,
  };
}

function expired(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return cancellation({
    fromStatus: 'AWAITING_PAYMENT',
    historySource: 'SYSTEM',
    reason: 'Payment expired',
    ...overrides,
  });
}

function delivery(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return cancellation({
    fromStatus: 'SHIPPING',
    toStatus: 'DELIVERY_UNSUCCESSFUL',
    deliveryStatus: DeliveryStatus.RETURNED,
    reason: null,
    historySource: 'KIOTVIET',
    requiresReturnReconciliation: true,
    ...overrides,
  });
}

const sources: InventorySourceDisposition[] = [
  'VERIFIED_LOCAL_ONLY',
  'VERIFIED_KIOTVIET',
  'UNKNOWN',
];

describe('M06 lifecycle effects policy', () => {
  it('allows local release eligibility for verified expired payment', () => {
    expect(
      evaluateLifecycleEffects(
        expired(),
        'VERIFIED_LOCAL_ONLY',
      ),
    ).toEqual({
      inventory: 'LOCAL_RELEASE_ELIGIBLE',
      promotion: 'CANCELLATION_REVIEW_REQUIRED',
      payment: 'NONE',
    });
  });

  it.each([
    'VERIFIED_KIOTVIET',
    'UNKNOWN',
  ] as const)(
    'requires reconciliation for expired payment with %s',
    source => {
      expect(
        evaluateLifecycleEffects(expired(), source),
      ).toEqual({
        inventory:
          'CANCELLATION_RECONCILIATION_REQUIRED',
        promotion:
          'CANCELLATION_REVIEW_REQUIRED',
        payment:
          'PAYMENT_REVIEW_REQUIRED',
      });
    },
  );

  it.each(sources)(
    'never directly releases operational cancellation for %s',
    source => {
      expect(
        evaluateLifecycleEffects(
          cancellation(),
          source,
        ),
      ).toEqual({
        inventory:
          'CANCELLATION_RECONCILIATION_REQUIRED',
        promotion:
          'CANCELLATION_REVIEW_REQUIRED',
        payment:
          'PAYMENT_REVIEW_REQUIRED',
      });
    },
  );

  it.each(sources)(
    'requires return reconciliation for %s',
    source => {
      expect(
        evaluateLifecycleEffects(delivery(), source),
      ).toEqual({
        inventory:
          'RETURN_RECONCILIATION_REQUIRED',
        promotion: 'NONE',
        payment:
          'PAYMENT_REVIEW_REQUIRED',
      });
    },
  );

  it.each([
    DeliveryStatus.FAILED,
    DeliveryStatus.RETURNING,
  ])(
    'does not release stock for delivery-only %s',
    deliveryStatus => {
      expect(
        evaluateLifecycleEffects(
          delivery({
            toStatus: 'SHIPPING',
            deliveryStatus,
            requiresReturnReconciliation: false,
          }),
          'VERIFIED_KIOTVIET',
        ),
      ).toEqual({
        inventory: 'NONE',
        promotion: 'NONE',
        payment: 'NONE',
      });
    },
  );

  it.each([
    DeliveryStatus.FAILED,
    DeliveryStatus.RETURNING,
  ])(
    'does not produce effects for unchanged %s',
    deliveryStatus => {
      expect(
        evaluateLifecycleEffects(
          delivery({
            changed: false,
            version: 3,
            toStatus: 'SHIPPING',
            deliveryStatus,
            requiresReturnReconciliation: false,
          }),
          'VERIFIED_KIOTVIET',
        ),
      ).toEqual({
        inventory: 'NONE',
        promotion: 'NONE',
        payment: 'NONE',
      });
    },
  );

  it.each([
    { orderId: 0 },
    { version: 3 },
    { fromStatus: 'DELIVERED' },
    { reason: null },
    { reason: ' ' },
    { deliveryStatus: DeliveryStatus.IN_TRANSIT },
  ])('rejects invalid cancellation result %j', overrides => {
    expect(() =>
      evaluateLifecycleEffects(
        cancellation(overrides),
        'VERIFIED_LOCAL_ONLY',
      ),
    ).toThrow(InternalServerErrorException);
  });

  it.each([
    { requiresReturnReconciliation: false },
    { deliveryStatus: DeliveryStatus.FAILED },
    { fromStatus: 'DELIVERED' },
  ])('rejects invalid return result %j', overrides => {
    expect(() =>
      evaluateLifecycleEffects(
        delivery(overrides),
        'VERIFIED_KIOTVIET',
      ),
    ).toThrow(InternalServerErrorException);
  });

  it('rejects unsupported inventory disposition', () => {
    const source =
      'UNVERIFIED' as InventorySourceDisposition;

    expect(() =>
      evaluateLifecycleEffects(
        cancellation(),
        source,
      ),
    ).toThrow(BadRequestException);
  });

  it('does not mutate the lifecycle result', () => {
    const result = Object.freeze(expired());

    evaluateLifecycleEffects(
      result,
      'VERIFIED_LOCAL_ONLY',
    );

    expect(result).toEqual(expired());
  });

  it('returns independent decision objects', () => {
    const result = expired();

    const first = evaluateLifecycleEffects(
      result,
      'VERIFIED_LOCAL_ONLY',
    );

    const second = evaluateLifecycleEffects(
      result,
      'VERIFIED_LOCAL_ONLY',
    );

    expect(first).not.toBe(second);
    expect(first).toEqual(second);
  });
});
