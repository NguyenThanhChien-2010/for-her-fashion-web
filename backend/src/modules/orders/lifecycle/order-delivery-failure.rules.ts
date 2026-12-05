import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

export interface DeliveryFailureOrderState {
  readonly status: string;
  readonly deliveryStatus: string;
  readonly deliveredAt: Date | null;
  readonly deliveryUnsuccessfulAt: Date | null;
}

export type DeliveryFailureEvidence =
  | {
      readonly source: 'KIOTVIET';
      readonly verified: boolean;
      readonly kind: 'FAILED' | 'RETURNING';
      readonly occurredAt: Date;
    }
  | {
      readonly source: 'KIOTVIET';
      readonly verified: boolean;
      readonly kind: 'RETURN_RECEIVED';
      readonly deliveryTerminated: boolean;
      readonly receiptVerified: boolean;
      readonly occurredAt: Date;
    };

export interface DeliveryFailureDecision {
  readonly status: 'SHIPPING' | 'DELIVERY_UNSUCCESSFUL';
  readonly deliveryStatus: 'FAILED' | 'RETURNING' | 'RETURNED';
  readonly deliveryUnsuccessfulAt: Date | null;
  readonly historySource: 'KIOTVIET';
  readonly requiresReturnReconciliation: boolean;
}

export function evaluateDeliveryFailure(
  order: Readonly<DeliveryFailureOrderState>,
  evidence: DeliveryFailureEvidence,
): DeliveryFailureDecision {
  if (evidence.source !== 'KIOTVIET') {
    throw new BadRequestException('Unsupported delivery source.');
  }

  if (evidence.verified !== true) {
    throw new ConflictException('Delivery evidence is not verified.');
  }

  if (
    !(evidence.occurredAt instanceof Date) ||
    !Number.isFinite(evidence.occurredAt.getTime())
  ) {
    throw new BadRequestException('Invalid delivery event time.');
  }

  if (
    order.status !== 'SHIPPING' ||
    order.deliveredAt !== null ||
    order.deliveryUnsuccessfulAt !== null
  ) {
    throw new ConflictException(
      'Order is not eligible for delivery failure processing.',
    );
  }

  if (
    order.deliveryStatus !== 'IN_TRANSIT' &&
    order.deliveryStatus !== 'FAILED' &&
    order.deliveryStatus !== 'RETURNING'
  ) {
    throw new ConflictException('Invalid current delivery status.');
  }

  switch (evidence.kind) {
    case 'FAILED':
      if (order.deliveryStatus === 'RETURNING') {
        throw new ConflictException(
          'Cannot regress returning delivery to failed.',
        );
      }

      return {
        status: 'SHIPPING',
        deliveryStatus: 'FAILED',
        deliveryUnsuccessfulAt: null,
        historySource: 'KIOTVIET',
        requiresReturnReconciliation: false,
      };

    case 'RETURNING':
      return {
        status: 'SHIPPING',
        deliveryStatus: 'RETURNING',
        deliveryUnsuccessfulAt: null,
        historySource: 'KIOTVIET',
        requiresReturnReconciliation: false,
      };

    case 'RETURN_RECEIVED':
      if (
        evidence.deliveryTerminated !== true ||
        evidence.receiptVerified !== true
      ) {
        throw new ConflictException(
          'Delivery termination and receipt must be verified.',
        );
      }

      return {
        status: 'DELIVERY_UNSUCCESSFUL',
        deliveryStatus: 'RETURNED',
        deliveryUnsuccessfulAt: new Date(
          evidence.occurredAt.getTime(),
        ),
        historySource: 'KIOTVIET',
        requiresReturnReconciliation: true,
      };

    default:
      throw new BadRequestException(
        'Unsupported delivery failure event.',
      );
  }
}
