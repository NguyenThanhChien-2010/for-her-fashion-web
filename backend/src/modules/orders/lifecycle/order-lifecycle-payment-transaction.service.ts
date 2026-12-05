import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import {
  OrderLifecycleVerificationService,
  type LifecycleVerificationQuery,
} from './order-lifecycle-verification.service';

import { OrderLifecyclePaymentService } from './order-lifecycle-payment.service';
import { OrderLifecycleInventoryService } from './order-lifecycle-inventory.service';
import { OrderLifecyclePromotionService } from './order-lifecycle-promotion.service';
import { OrderLifecycleOrchestrationService } from './order-lifecycle-orchestration.service';
import { OrderLifecycleReplayService } from './order-lifecycle-replay.service';

import { buildLifecycleEventIdentity } from './order-lifecycle-event.identity';
import { buildLifecycleRequestHash } from './order-lifecycle-request-hash';

export interface PaymentExpiryTransactionResult {
  readonly replayed: boolean;
  readonly response: Prisma.JsonValue;
}

/**
 * Internal payment-expiry transaction prototype.
 *
 * Not registered or activated in production until payment finality,
 * writer locking, and durable consumer contracts are agreed.
 */
@Injectable()
export class OrderLifecyclePaymentTransactionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly verification: OrderLifecycleVerificationService,
    private readonly payment: OrderLifecyclePaymentService,
    private readonly replay: OrderLifecycleReplayService,
    private readonly orchestration: OrderLifecycleOrchestrationService,
    private readonly inventory: OrderLifecycleInventoryService,
    private readonly promotion: OrderLifecyclePromotionService,
  ) {}

  async execute(
    query: Readonly<LifecycleVerificationQuery>,
  ): Promise<PaymentExpiryTransactionResult> {
    const command = await this.verification.prepare(query);

    const request = command.request;
    const evaluatedAt = command.evaluatedAt;

    if (
      request.operation !== 'PAYMENT_EXPIRED' ||
      command.sourceVerified !== true ||
      command.paymentVerified !== true ||
      !(evaluatedAt instanceof Date) ||
      !Number.isFinite(evaluatedAt.getTime()) ||
      evaluatedAt.getTime() > Date.now()
    ) {
      throw new ConflictException(
        'Verified payment expiry evidence is required.',
      );
    }

    if (request.disposition !== 'VERIFIED_LOCAL_ONLY') {
      throw new ServiceUnavailableException(
        'External payment expiry reconciliation is not enabled.',
      );
    }

    const orderId = request.orderId;
    const expectedVersion = command.expectedVersion;
    const sourceEventId = request.sourceEventId;
    const evaluationTime = new Date(evaluatedAt.getTime());

    // Preserve the existing replay scope; reject legacy responses.
    const identity = {
      ...buildLifecycleEventIdentity({
        orderId,
        source: 'PAYMENT',
        sourceEventId,
        operation: 'PAYMENT_EXPIRED',
      }),
      scope: 'orders.lifecycle',
    };

    const requestHash = buildLifecycleRequestHash(request);

    return this.prisma.$transaction(
      async tx => {
        const claim = await this.replay.claim(
          tx,
          identity,
          requestHash,
        );

        if (claim.kind === 'REPLAY') {
          const response = claim.response;

          if (
            !response ||
            typeof response !== 'object' ||
            Array.isArray(response) ||
            response.schemaVersion !== 2 ||
            response.operation !== 'PAYMENT_EXPIRED' ||
            response.orderId !== orderId ||
            response.toStatus !== 'CANCELLED' ||
            typeof response.version !== 'number' ||
            !Number.isInteger(response.version) ||
            response.version < 2 ||
            response.inventoryApplied !== true ||
            (
              response.promotionOutcome !== 'NONE' &&
              response.promotionOutcome !== 'REVIEW_REQUIRED' &&
              response.promotionOutcome !== 'BIRTHDAY_RELEASED'
            )
          ) {
            throw new ConflictException(
              'Stored payment expiry result requires reconciliation.',
            );
          }

          return { replayed: true, response };
        }

        await this.payment.assertLocalExpiryEligibility(
          tx,
          orderId,
          expectedVersion,
          evaluationTime,
        );

        const result = await this.orchestration.cancel(
          tx,
          orderId,
          expectedVersion,
          {
            source: 'PAYMENT_EXPIRED',
            verified: true,
            paymentOutcome: 'NOT_COLLECTED',
            now: evaluationTime,
          },
          'VERIFIED_LOCAL_ONLY',
        );

        const transition = result.transition;

        if (
          transition.orderId !== orderId ||
          transition.previousVersion !== expectedVersion ||
          transition.version !== expectedVersion + 1 ||
          transition.changed !== true ||
          transition.fromStatus !== 'AWAITING_PAYMENT' ||
          transition.toStatus !== 'CANCELLED' ||
          transition.deliveryStatus !== 'NOT_SHIPPED' ||
          transition.reason !== 'Payment expired' ||
          transition.historySource !== 'SYSTEM' ||
          transition.requiresReturnReconciliation !== false ||
          result.historyRecorded !== true ||
          result.eventsRecorded !== 1 ||
          result.effects.inventory !== 'LOCAL_RELEASE_ELIGIBLE'
        ) {
          throw new ConflictException(
            'Invalid payment expiry transition.',
          );
        }

        const inventory = await this.inventory.apply(
          tx,
          transition,
          'VERIFIED_LOCAL_ONLY',
        );

        if (inventory.decision !== 'LOCAL_RELEASE_ELIGIBLE' ||
            inventory.movements.length === 0) {
          throw new ConflictException(
            'Inventory release did not produce a valid result.',
          );
        }

        const promotionOutcome = await this.promotion.apply(
          tx,
          transition,
          'VERIFIED_LOCAL_ONLY',
        );

        const response = {
          schemaVersion: 2,
          operation: 'PAYMENT_EXPIRED',
          orderId,
          previousVersion: transition.previousVersion,
          version: transition.version,
          fromStatus: transition.fromStatus,
          toStatus: transition.toStatus,
          inventoryApplied: true,
          promotionOutcome,
          historyRecorded: result.historyRecorded,
          eventsRecorded: result.eventsRecorded,
        } satisfies Prisma.InputJsonObject;

        await this.replay.complete(
          tx,
          claim.id,
          identity,
          requestHash,
          response,
        );

        return {
          replayed: false,
          response,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5000,
        timeout: 15000,
      },
    );
  }
}
