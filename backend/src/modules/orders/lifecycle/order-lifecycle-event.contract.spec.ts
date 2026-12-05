
import {
  InternalServerErrorException,
} from '@nestjs/common';

import {
  DeliveryStatus,
} from '@prisma/client';

import type {
  LifecyclePersistenceResult,
} from './order-lifecycle-persistence.service';

import {
  buildOrderLifecycleEvents,
} from './order-lifecycle-event.contract';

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

function delivery(
  overrides: Partial<LifecyclePersistenceResult> = {},
): LifecyclePersistenceResult {
  return cancellation({
    fromStatus: 'SHIPPING',
    toStatus: 'DELIVERY_UNSUCCESSFUL',
    deliveryStatus: DeliveryStatus.RETURNED,
    reason: null,
    requiresReturnReconciliation: true,
    ...overrides,
  });
}

describe('M06 lifecycle event contract', () => {
  it.each([
    'AWAITING_CONFIRMATION',
    'CONFIRMED',
  ])('builds both operational cancellation events from %s', fromStatus => {
    const events = buildOrderLifecycleEvents(
      cancellation({ fromStatus }),
    );

    expect(
      events.map(event => event.eventType),
    ).toEqual([
      'OrderStatusChanged',
      'OrderCancelled',
    ]);

    expect(events).toHaveLength(2);
  });

  it('preserves aggregate identity and cancellation reason', () => {
    const events = buildOrderLifecycleEvents(
      cancellation(),
    );

    expect(events[1]).toEqual({
      eventType: 'OrderCancelled',
      aggregateType: 'Order',
      aggregateId: '1',
      payload: {
        orderId: '1',
        previousVersion: 3,
        version: 4,
        fromStatus: 'AWAITING_CONFIRMATION',
        toStatus: 'CANCELLED',
        deliveryStatus: 'NOT_SHIPPED',
        source: 'KIOTVIET',
        reason: 'Verified cancellation',
      },
    });
  });

  it('emits only OrderCancelled for payment expiry', () => {
    const events = buildOrderLifecycleEvents(
      cancellation({
        fromStatus: 'AWAITING_PAYMENT',
        reason: 'Payment expired',
        historySource: 'SYSTEM',
      }),
    );

    expect(events).toHaveLength(1);

    expect(events[0].eventType)
      .toBe('OrderCancelled');

    expect(events[0].payload.source)
      .toBe('SYSTEM');
  });

  it('emits OrderStatusChanged for finalized failed delivery', () => {
    const events = buildOrderLifecycleEvents(
      delivery(),
    );

    expect(events).toHaveLength(1);

    expect(events[0].eventType)
      .toBe('OrderStatusChanged');

    expect(events[0].payload.toStatus)
      .toBe('DELIVERY_UNSUCCESSFUL');

    expect(events[0].payload.deliveryStatus)
      .toBe('RETURNED');
  });

  it.each([
    DeliveryStatus.FAILED,
    DeliveryStatus.RETURNING,
  ])('does not emit order status events for delivery-only %s', deliveryStatus => {
    const events = buildOrderLifecycleEvents(
      delivery({
        toStatus: 'SHIPPING',
        deliveryStatus,
        requiresReturnReconciliation: false,
      }),
    );

    expect(events).toEqual([]);
  });

  it('does not emit events for an unchanged delivery', () => {
    const events = buildOrderLifecycleEvents(
      delivery({
        changed: false,
        version: 3,
        toStatus: 'SHIPPING',
        deliveryStatus: DeliveryStatus.FAILED,
        requiresReturnReconciliation: false,
      }),
    );

    expect(events).toEqual([]);
  });

  it.each([
    { orderId: 0 },
    { orderId: 2147483648 },
    { previousVersion: 0 },
    { version: 3 },
    { version: 5 },
    { version: 2147483648 },
  ])('rejects inconsistent event identity or version %j', overrides => {
    expect(() =>
      buildOrderLifecycleEvents(
        cancellation(overrides),
      ),
    ).toThrow(
      InternalServerErrorException,
    );
  });

  it.each([
    { fromStatus: 'DELIVERED' },
    { fromStatus: 'SHIPPING' },
    { fromStatus: 'AWAITING_PAYMENT' },
    { historySource: 'SYSTEM' as const },
    { reason: null },
    { reason: ' ' },
    { reason: 'a'.repeat(256) },
    { deliveryStatus: DeliveryStatus.IN_TRANSIT },
    { requiresReturnReconciliation: true },
  ])('rejects invalid cancellation event %j', overrides => {
    expect(() =>
      buildOrderLifecycleEvents(
        cancellation(overrides),
      ),
    ).toThrow(
      InternalServerErrorException,
    );
  });

  it.each([
    { fromStatus: 'DELIVERED' },
    { deliveryStatus: DeliveryStatus.FAILED },
    { historySource: 'SYSTEM' as const },
    { reason: 'Unexpected reason' },
    { requiresReturnReconciliation: false },
  ])('rejects invalid unsuccessful delivery event %j', overrides => {
    expect(() =>
      buildOrderLifecycleEvents(
        delivery(overrides),
      ),
    ).toThrow(
      InternalServerErrorException,
    );
  });

  it('rejects invalid payment expiry reason', () => {
    expect(() =>
      buildOrderLifecycleEvents(
        cancellation({
          fromStatus: 'AWAITING_PAYMENT',
          historySource: 'SYSTEM',
          reason: 'Unexpected reason',
        }),
      ),
    ).toThrow(
      InternalServerErrorException,
    );
  });

  it('rejects unsupported order status transitions', () => {
    expect(() =>
      buildOrderLifecycleEvents(
        cancellation({
          toStatus: 'DELIVERED',
        }),
      ),
    ).toThrow(
      InternalServerErrorException,
    );
  });

  it('rejects unchanged results with different statuses', () => {
    expect(() =>
      buildOrderLifecycleEvents(
        cancellation({
          changed: false,
          version: 3,
        }),
      ),
    ).toThrow(
      InternalServerErrorException,
    );
  });

  it('rejects inconsistent delivery-only results', () => {
    expect(() =>
      buildOrderLifecycleEvents(
        delivery({
          toStatus: 'SHIPPING',
          deliveryStatus: DeliveryStatus.FAILED,
          requiresReturnReconciliation: true,
        }),
      ),
    ).toThrow(
      InternalServerErrorException,
    );
  });

  it('produces independent payload objects', () => {
    const events = buildOrderLifecycleEvents(
      cancellation(),
    );

    expect(events[0].payload)
      .not.toBe(events[1].payload);

    expect(events[0].payload)
      .toEqual(events[1].payload);
  });

  it('does not mutate the lifecycle result', () => {
    const result = Object.freeze(
      cancellation(),
    );

    buildOrderLifecycleEvents(result);

    expect(result).toEqual(
      cancellation(),
    );
  });
});
