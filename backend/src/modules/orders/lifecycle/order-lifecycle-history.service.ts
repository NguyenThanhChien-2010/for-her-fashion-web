import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import {
  DeliveryStatus,
  StatusSource,
  type Prisma,
} from '@prisma/client';

import type {
  LifecyclePersistenceResult,
} from './order-lifecycle-persistence.service';

function isPositiveInt32(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 2_147_483_647
  );
}

@Injectable()
export class OrderLifecycleHistoryService {
  async record(
    tx: Prisma.TransactionClient,
    result: Readonly<LifecyclePersistenceResult>,
  ): Promise<boolean> {
    if (
      !isPositiveInt32(result.orderId) ||
      !isPositiveInt32(result.previousVersion) ||
      !isPositiveInt32(result.version) ||
      typeof result.changed !== 'boolean' ||
      result.version !==
        result.previousVersion + (result.changed ? 1 : 0)
    ) {
      throw new InternalServerErrorException(
        'Invalid lifecycle result.',
      );
    }

    if (!result.changed) {
      if (
        result.fromStatus !== 'SHIPPING' ||
        result.toStatus !== 'SHIPPING' ||
        result.historySource !== 'KIOTVIET' ||
        result.reason !== null ||
        result.requiresReturnReconciliation !== false ||
        (
          result.deliveryStatus !== DeliveryStatus.FAILED &&
          result.deliveryStatus !== DeliveryStatus.RETURNING
        )
      ) {
        throw new InternalServerErrorException(
          'Inconsistent unchanged lifecycle result.',
        );
      }

      return false;
    }

    if (result.fromStatus === result.toStatus) {
      if (
        result.toStatus !== 'SHIPPING' ||
        result.historySource !== 'KIOTVIET' ||
        result.reason !== null ||
        result.requiresReturnReconciliation !== false ||
        (
          result.deliveryStatus !== DeliveryStatus.FAILED &&
          result.deliveryStatus !== DeliveryStatus.RETURNING
        )
      ) {
        throw new InternalServerErrorException(
          'Invalid delivery-only transition.',
        );
      }

      return false;
    }

    if (result.toStatus === 'CANCELLED') {
      const validSource =
        (
          result.historySource === 'KIOTVIET' &&
          (
            result.fromStatus === 'AWAITING_CONFIRMATION' ||
            result.fromStatus === 'CONFIRMED'
          )
        ) ||
        (
          result.historySource === 'SYSTEM' &&
          result.fromStatus === 'AWAITING_PAYMENT' &&
          result.reason === 'Payment expired'
        );

      if (
        !validSource ||
        result.deliveryStatus !== DeliveryStatus.NOT_SHIPPED ||
        result.requiresReturnReconciliation !== false ||
        typeof result.reason !== 'string' ||
        result.reason.trim().length === 0 ||
        Array.from(result.reason).length > 255
      ) {
        throw new InternalServerErrorException(
          'Invalid cancellation history transition.',
        );
      }
    } else if (
      result.toStatus === 'DELIVERY_UNSUCCESSFUL'
    ) {
      if (
        result.fromStatus !== 'SHIPPING' ||
        result.historySource !== 'KIOTVIET' ||
        result.deliveryStatus !== DeliveryStatus.RETURNED ||
        result.requiresReturnReconciliation !== true ||
        result.reason !== null
      ) {
        throw new InternalServerErrorException(
          'Invalid unsuccessful delivery transition.',
        );
      }
    } else {
      throw new InternalServerErrorException(
        'Unsupported lifecycle history transition.',
      );
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId: result.orderId,
        fromStatus: result.fromStatus,
        toStatus: result.toStatus,
        source: StatusSource[result.historySource],
        actorId: null,
        note: result.reason,
      },
    });

    return true;
  }
}
