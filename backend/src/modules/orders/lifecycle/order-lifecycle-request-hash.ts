
import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';

import {
  buildLifecycleEventIdentity,
  type LifecycleEventIdentityInput,
} from './order-lifecycle-event.identity';

import type {
  InventorySourceDisposition,
} from './order-lifecycle-effects.policy';

interface RequestBase {
  readonly orderId: number;
  readonly sourceEventId: string;
}

export type LifecycleHashRequest =
  | (
      RequestBase & {
        readonly operation: 'CANCEL';
        readonly reason: string;
        readonly disposition: InventorySourceDisposition;
      }
    )
  | (
      RequestBase & {
        readonly operation: 'PAYMENT_EXPIRED';
        readonly paymentOutcome: 'NOT_COLLECTED';
        readonly disposition: InventorySourceDisposition;
      }
    )
  | (
      RequestBase & {
        readonly operation:
          | 'DELIVERY_FAILED'
          | 'DELIVERY_RETURNING';
        readonly occurredAt: Date;
      }
    )
  | (
      RequestBase & {
        readonly operation: 'DELIVERY_RETURN_RECEIVED';
        readonly receiptId: number;
        readonly sourceDocumentId: string;
      }
    );

function invalid(): never {
  throw new BadRequestException(
    'Invalid lifecycle hash request.',
  );
}

function validDisposition(
  disposition: InventorySourceDisposition,
): boolean {
  return (
    disposition === 'VERIFIED_LOCAL_ONLY' ||
    disposition === 'VERIFIED_KIOTVIET' ||
    disposition === 'UNKNOWN'
  );
}

export function buildLifecycleRequestHash(
  request: Readonly<LifecycleHashRequest>,
): string {
  const identityInput: LifecycleEventIdentityInput = {
    orderId: request.orderId,

    source:
      request.operation === 'PAYMENT_EXPIRED'
        ? 'PAYMENT'
        : 'KIOTVIET',

    sourceEventId: request.sourceEventId,
    operation: request.operation,
  };

  const identity =
    buildLifecycleEventIdentity(identityInput);

  let payload: Record<string, string | number>;

  switch (request.operation) {
    case 'CANCEL': {
      if (
        typeof request.reason !== 'string' ||
        request.reason.trim().length === 0 ||
        Array.from(request.reason.trim()).length > 255 ||
        !validDisposition(request.disposition)
      ) {
        return invalid();
      }

      payload = {
        reason: request.reason.trim(),
        disposition: request.disposition,
      };

      break;
    }

    case 'PAYMENT_EXPIRED': {
      if (
        request.paymentOutcome !== 'NOT_COLLECTED' ||
        !validDisposition(request.disposition)
      ) {
        return invalid();
      }

      payload = {
        paymentOutcome: request.paymentOutcome,
        disposition: request.disposition,
      };

      break;
    }

    case 'DELIVERY_FAILED':
    case 'DELIVERY_RETURNING': {
      if (
        !(request.occurredAt instanceof Date) ||
        !Number.isFinite(request.occurredAt.getTime())
      ) {
        return invalid();
      }

      payload = {
        occurredAt: request.occurredAt.toISOString(),
      };

      break;
    }

    case 'DELIVERY_RETURN_RECEIVED': {
      if (
        !Number.isInteger(request.receiptId) ||
        request.receiptId < 1 ||
        request.receiptId > 2_147_483_647 ||
        typeof request.sourceDocumentId !== 'string' ||
        request.sourceDocumentId.length === 0 ||
        request.sourceDocumentId.length > 100 ||
        request.sourceDocumentId.trim() !==
          request.sourceDocumentId
      ) {
        return invalid();
      }

      payload = {
        receiptId: request.receiptId,
        sourceDocumentId: request.sourceDocumentId,
      };

      break;
    }

    default:
      return invalid();
  }

  return createHash('sha256')
    .update(
      JSON.stringify({
        schemaVersion: 1,
        scope: identity.scope,
        subjectKey: identity.subjectKey,
        eventKey: identity.key,
        operation: request.operation,
        payload,
      }),
    )
    .digest('hex');
}
