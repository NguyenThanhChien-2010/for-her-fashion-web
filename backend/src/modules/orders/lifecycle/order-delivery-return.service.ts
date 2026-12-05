
import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import type { Prisma } from '@prisma/client';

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

export interface FinalizeDeliveryReturnCommand {
  readonly orderId: number;
  readonly expectedVersion: number;
  readonly receiptId: number;
  readonly sourceDocumentId: string;
  readonly sourceVerified: boolean;
  readonly deliveryTerminated: boolean;
  readonly receiptVerified: boolean;
}

export interface FinalizeDeliveryReturnResult {
  readonly transition: LifecyclePersistenceResult;
  readonly receipt: DeliveryReceiptVerification;
  readonly historyRecorded: boolean;
}

@Injectable()
export class OrderDeliveryReturnService {
  constructor(
    private readonly receipts: OrderDeliveryReceiptService,
    private readonly persistence: OrderLifecyclePersistenceService,
    private readonly history: OrderLifecycleHistoryService,
  ) {}

  async finalize(
    tx: Prisma.TransactionClient,
    command: Readonly<FinalizeDeliveryReturnCommand>,
  ): Promise<FinalizeDeliveryReturnResult> {
    if (
      command.sourceVerified !== true ||
      command.deliveryTerminated !== true ||
      command.receiptVerified !== true
    ) {
      throw new ConflictException(
        'Return source, termination and receipt must be verified.',
      );
    }

    const receipt = await this.receipts.validate(
      tx,
      command.orderId,
      command.receiptId,
      command.sourceDocumentId,
    );

    if (
      receipt.orderId !== command.orderId ||
      receipt.receiptId !== command.receiptId ||
      receipt.sourceDocumentId !== command.sourceDocumentId
    ) {
      throw new InternalServerErrorException(
        'Return receipt verification mismatch.',
      );
    }

    const transition =
      await this.persistence.recordDeliveryFailure(
        tx,
        command.orderId,
        command.expectedVersion,
        {
          source: 'KIOTVIET',
          verified: true,
          kind: 'RETURN_RECEIVED',
          deliveryTerminated: true,
          receiptVerified: true,
          occurredAt: receipt.receivedAt,
        },
      );

    if (
      transition.changed !== true ||
      transition.orderId !== command.orderId ||
      transition.previousVersion !== command.expectedVersion ||
      transition.version !== command.expectedVersion + 1 ||
      transition.fromStatus !== 'SHIPPING' ||
      transition.toStatus !== 'DELIVERY_UNSUCCESSFUL' ||
      transition.deliveryStatus !== 'RETURNED' ||
      transition.historySource !== 'KIOTVIET' ||
      transition.reason !== null ||
      transition.requiresReturnReconciliation !== true
    ) {
      throw new InternalServerErrorException(
        'Unexpected delivery return transition.',
      );
    }

    const historyRecorded = await this.history.record(
      tx,
      transition,
    );

    if (historyRecorded !== true) {
      throw new InternalServerErrorException(
        'Delivery return history was not recorded.',
      );
    }

    return {
      transition,
      receipt,
      historyRecorded,
    };
  }
}
