
import { BadRequestException } from '@nestjs/common';

import { createHash } from 'node:crypto';

export interface LifecycleEventIdentityInput {
  readonly orderId: number;
  readonly source: 'KIOTVIET' | 'PAYMENT';
  readonly sourceEventId: string;
  readonly operation:
    | 'CANCEL'
    | 'PAYMENT_EXPIRED'
    | 'DELIVERY_FAILED'
    | 'DELIVERY_RETURNING'
    | 'DELIVERY_RETURN_RECEIVED';
}

export interface LifecycleEventIdentity {
  readonly subjectKey: string;
  readonly scope: string;
  readonly key: string;
}

export function buildLifecycleEventIdentity(
  input: Readonly<LifecycleEventIdentityInput>,
): LifecycleEventIdentity {
  if (
    !Number.isInteger(input.orderId) ||
    input.orderId < 1 ||
    input.orderId > 2_147_483_647
  ) {
    throw new BadRequestException('Invalid order ID.');
  }

  if (
    input.source !== 'KIOTVIET' &&
    input.source !== 'PAYMENT'
  ) {
    throw new BadRequestException('Invalid event source.');
  }

  if (
    typeof input.sourceEventId !== 'string' ||
    input.sourceEventId.length < 1 ||
    input.sourceEventId.length > 128 ||
    /[^\x21-\x7e]/.test(input.sourceEventId)
  ) {
    throw new BadRequestException(
      'Invalid source event identity.',
    );
  }

  const allowedOperations =
    input.source === 'PAYMENT'
      ? ['PAYMENT_EXPIRED']
      : [
          'CANCEL',
          'DELIVERY_FAILED',
          'DELIVERY_RETURNING',
          'DELIVERY_RETURN_RECEIVED',
        ];

  if (!allowedOperations.includes(input.operation)) {
    throw new BadRequestException(
      'Invalid operation for event source.',
    );
  }

  const key = createHash('sha256')
    .update(
      JSON.stringify({
        source: input.source,
        sourceEventId: input.sourceEventId,
      }),
    )
    .digest('hex');

  return {
    subjectKey: String(input.orderId),
    scope: 'orders.lifecycle',
    key,
  };
}
