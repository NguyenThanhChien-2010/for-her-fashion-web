
import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import type { Prisma } from '@prisma/client';

import type {
  CancellationEvidence,
} from './order-cancellation.rules';

import type {
  DeliveryFailureEvidence,
} from './order-delivery-failure.rules';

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

import {
  OrderLifecycleOutboxService,
} from './order-lifecycle-outbox.service';

import {
  evaluateLifecycleEffects,
  type InventorySourceDisposition,
  type LifecycleEffectsDecision,
} from './order-lifecycle-effects.policy';

import {
  buildOrderLifecycleEvents,
} from './order-lifecycle-event.contract';

import { BadRequestException } from '@nestjs/common';

export interface LifecycleOrchestrationResult {
  readonly transition: LifecyclePersistenceResult;
  readonly historyRecorded: boolean;
  readonly eventsRecorded: number;
  readonly effects: LifecycleEffectsDecision;
}

@Injectable()
export class OrderLifecycleOrchestrationService {
  constructor(
    private readonly persistence: OrderLifecyclePersistenceService,
    private readonly history: OrderLifecycleHistoryService,
    private readonly deliveryReturn: OrderDeliveryReturnService,
    private readonly outbox: OrderLifecycleOutboxService,
  ) {}

  private async complete(
    tx: Prisma.TransactionClient,
    transition: LifecyclePersistenceResult,
    historyRecorded: boolean,
    disposition: InventorySourceDisposition,
  ): Promise<LifecycleOrchestrationResult> {
    const effects = evaluateLifecycleEffects(
      transition,
      disposition,
    );

    const expectedHistory =
      transition.changed &&
      transition.fromStatus !== transition.toStatus;

    if (historyRecorded !== expectedHistory) {
      throw new InternalServerErrorException(
        'Unexpected lifecycle history result.',
      );
    }

    const expectedEvents =
      buildOrderLifecycleEvents(transition).length;

    const eventsRecorded = await this.outbox.record(
      tx,
      transition,
    );

    if (eventsRecorded !== expectedEvents) {
      throw new InternalServerErrorException(
        'Unexpected lifecycle outbox result.',
      );
    }

    return {
      transition,
      historyRecorded,
      eventsRecorded,
      effects,
    };
  }

  async cancel(
    tx: Prisma.TransactionClient,
    orderId: number,
    expectedVersion: number,
    evidence: CancellationEvidence,
    disposition: InventorySourceDisposition,
  ): Promise<LifecycleOrchestrationResult> {
    const transition = await this.persistence.cancel(
      tx,
      orderId,
      expectedVersion,
      evidence,
    );

    const historyRecorded = await this.history.record(
      tx,
      transition,
    );

    return this.complete(
      tx,
      transition,
      historyRecorded,
      disposition,
    );
  }

  async recordDeliveryFailure(
    tx: Prisma.TransactionClient,
    orderId: number,
    expectedVersion: number,
    evidence: DeliveryFailureEvidence,
  ): Promise<LifecycleOrchestrationResult> {
    if (evidence.kind === 'RETURN_RECEIVED') {
      throw new BadRequestException(
        'Return receipt finalization requires the receipt workflow.',
      );
    }

    const transition =
      await this.persistence.recordDeliveryFailure(
        tx,
        orderId,
        expectedVersion,
        evidence,
      );

    const historyRecorded = await this.history.record(
      tx,
      transition,
    );

    return this.complete(
      tx,
      transition,
      historyRecorded,
      'VERIFIED_KIOTVIET',
    );
  }

  async finalizeDeliveryReturn(
    tx: Prisma.TransactionClient,
    command: Readonly<FinalizeDeliveryReturnCommand>,
  ): Promise<LifecycleOrchestrationResult> {
    const result = await this.deliveryReturn.finalize(
      tx,
      command,
    );

    return this.complete(
      tx,
      result.transition,
      result.historyRecorded,
      'VERIFIED_KIOTVIET',
    );
  }
}
