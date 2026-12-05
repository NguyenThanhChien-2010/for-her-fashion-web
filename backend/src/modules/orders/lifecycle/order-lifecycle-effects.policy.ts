
import {
  BadRequestException,
} from '@nestjs/common';

import type {
  LifecyclePersistenceResult,
} from './order-lifecycle-persistence.service';

import {
  buildOrderLifecycleEvents,
} from './order-lifecycle-event.contract';

export type InventorySourceDisposition =
  | 'VERIFIED_LOCAL_ONLY'
  | 'VERIFIED_KIOTVIET'
  | 'UNKNOWN';

export interface LifecycleEffectsDecision {
  readonly inventory:
    | 'NONE'
    | 'LOCAL_RELEASE_ELIGIBLE'
    | 'CANCELLATION_RECONCILIATION_REQUIRED'
    | 'RETURN_RECONCILIATION_REQUIRED';

  readonly promotion:
    | 'NONE'
    | 'CANCELLATION_REVIEW_REQUIRED';

  readonly payment:
    | 'NONE'
    | 'PAYMENT_REVIEW_REQUIRED';
}

export function evaluateLifecycleEffects(
  result: Readonly<LifecyclePersistenceResult>,
  sourceDisposition: InventorySourceDisposition,
): LifecycleEffectsDecision {
  if (
    sourceDisposition !== 'VERIFIED_LOCAL_ONLY' &&
    sourceDisposition !== 'VERIFIED_KIOTVIET' &&
    sourceDisposition !== 'UNKNOWN'
  ) {
    throw new BadRequestException(
      'Invalid inventory source disposition.',
    );
  }

  // Validate the transition using the approved
  // lifecycle event contract.
  const events = buildOrderLifecycleEvents(result);

  if (!result.changed || events.length === 0) {
    return {
      inventory: 'NONE',
      promotion: 'NONE',
      payment: 'NONE',
    };
  }

  if (result.toStatus === 'CANCELLED') {
    const eligibleLocalRelease =
      sourceDisposition === 'VERIFIED_LOCAL_ONLY' &&
      result.historySource === 'SYSTEM' &&
      result.fromStatus === 'AWAITING_PAYMENT' &&
      result.reason === 'Payment expired';

    return {
      inventory: eligibleLocalRelease
        ? 'LOCAL_RELEASE_ELIGIBLE'
        : 'CANCELLATION_RECONCILIATION_REQUIRED',

      promotion: 'CANCELLATION_REVIEW_REQUIRED',

      payment: eligibleLocalRelease
        ? 'NONE'
        : 'PAYMENT_REVIEW_REQUIRED',
    };
  }

  if (
    result.toStatus === 'DELIVERY_UNSUCCESSFUL' &&
    result.requiresReturnReconciliation
  ) {
    return {
      inventory: 'RETURN_RECONCILIATION_REQUIRED',
      promotion: 'NONE',
      payment: 'PAYMENT_REVIEW_REQUIRED',
    };
  }

  return {
    inventory: 'NONE',
    promotion: 'NONE',
    payment: 'NONE',
  };
}
