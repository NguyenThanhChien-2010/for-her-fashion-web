
import {
  InternalServerErrorException,
} from '@nestjs/common';

import type {
  LifecyclePersistenceResult,
} from './order-lifecycle-persistence.service';

import { isKiotVietProgress } from './order-kiotviet-progress.rules';

export interface OrderLifecycleEvent {
  readonly eventType:
    | 'OrderCancelled'
    | 'OrderStatusChanged'
    | 'OrderDelivered';

  readonly aggregateType: 'Order';
  readonly aggregateId: string;

  readonly payload: {
    orderId: string;
    previousVersion: number;
    version: number;
    fromStatus: string;
    toStatus: string;
    deliveryStatus: string;
    source: 'KIOTVIET' | 'SYSTEM';
    reason: string | null;
    deliveredAt?: string;
  };
}

function invalid(): never {
  throw new InternalServerErrorException(
    'Invalid lifecycle event data.',
  );
}

function isPositiveInt32(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 2_147_483_647
  );
}

function cancellationEventTypes(
  result: Readonly<LifecyclePersistenceResult>,
): OrderLifecycleEvent['eventType'][] {
  if (
    result.deliveryStatus !== 'NOT_SHIPPED' ||
    result.requiresReturnReconciliation !== false ||
    typeof result.reason !== 'string' ||
    result.reason.trim().length === 0 ||
    Array.from(result.reason).length > 255
  ) {
    return invalid();
  }

  if (
    result.historySource === 'KIOTVIET' &&
    (result.fromStatus === 'AWAITING_CONFIRMATION' || result.fromStatus === 'CONFIRMED')
  ) {
    return ['OrderStatusChanged', 'OrderCancelled'];
  }

  if (
    result.historySource === 'SYSTEM' &&
    result.fromStatus === 'AWAITING_PAYMENT' &&
    result.reason === 'Payment expired'
  ) {
    return ['OrderCancelled'];
  }

  return invalid();
}

function progressEvents(
  result: Readonly<LifecyclePersistenceResult>,
  makeEvent: (eventType: OrderLifecycleEvent['eventType']) => OrderLifecycleEvent,
): OrderLifecycleEvent[] {
  const statusChanged = makeEvent('OrderStatusChanged');
  if (result.toStatus !== 'DELIVERED') return [statusChanged];

  const deliveredAt = result.deliveredAt;
  if (!(deliveredAt instanceof Date) || !Number.isFinite(deliveredAt.getTime())) {
    return invalid();
  }

  const delivered = makeEvent('OrderDelivered');
  return [statusChanged, {
    ...delivered,
    payload: { ...delivered.payload, deliveredAt: deliveredAt.toISOString() },
  }];
}

export function buildOrderLifecycleEvents(
  result: Readonly<LifecyclePersistenceResult>,
): OrderLifecycleEvent[] {
  if (
    !isPositiveInt32(result.orderId) ||
    !isPositiveInt32(result.previousVersion) ||
    !isPositiveInt32(result.version) ||
    typeof result.changed !== 'boolean' ||
    result.version !==
      result.previousVersion + (result.changed ? 1 : 0)
  ) {
    return invalid();
  }

  if (result.fromStatus === result.toStatus) {
    if (
      result.fromStatus !== 'SHIPPING' ||
      result.historySource !== 'KIOTVIET' ||
      result.reason !== null ||
      result.requiresReturnReconciliation !== false ||
      (
        result.deliveryStatus !== 'FAILED' &&
        result.deliveryStatus !== 'RETURNING'
      )
    ) {
      return invalid();
    }

    // Delivery-only changes must not emit a false
    // order-status transition.
    return [];
  }

  if (!result.changed) {
    return invalid();
  }

  const makeEvent = (
    eventType: OrderLifecycleEvent['eventType'],
  ): OrderLifecycleEvent => ({
    eventType,
    aggregateType: 'Order',
    aggregateId: String(result.orderId),

    payload: {
      orderId: String(result.orderId),
      previousVersion: result.previousVersion,
      version: result.version,
      fromStatus: result.fromStatus,
      toStatus: result.toStatus,
      deliveryStatus: result.deliveryStatus,
      source: result.historySource,
      reason: result.reason,
    },
  });

  if (result.toStatus === 'CANCELLED') {
    return cancellationEventTypes(result).map(makeEvent);
  }

  if (
    result.fromStatus === 'SHIPPING' &&
    result.toStatus === 'DELIVERY_UNSUCCESSFUL' &&
    result.deliveryStatus === 'RETURNED' &&
    result.historySource === 'KIOTVIET' &&
    result.reason === null &&
    result.requiresReturnReconciliation === true
  ) {
    return [makeEvent('OrderStatusChanged')];
  }

  if (isKiotVietProgress(result)) {
    return progressEvents(result, makeEvent);
  }

  return invalid();
}
