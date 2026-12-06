
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import { DeliveryStatus, Prisma } from '@prisma/client';
import { buildOrderLifecycleEvents } from './order-lifecycle-event.contract';
import { evaluateLifecycleEffects } from './order-lifecycle-effects.policy';
import type { LifecyclePersistenceResult } from './order-lifecycle-persistence.service';

import { PrismaService } from '../../prisma/prisma.service';

import {
  buildLifecycleEventIdentity,
} from './order-lifecycle-event.identity';

import {
  buildLifecycleRequestHash,
  type LifecycleHashRequest,
} from './order-lifecycle-request-hash';

import {
  OrderLifecycleReplayService,
} from './order-lifecycle-replay.service';

import {
  OrderLifecycleOrchestrationService,
  type LifecycleOrchestrationResult,
} from './order-lifecycle-orchestration.service';

const deliveryStatuses: readonly string[] = Object.values(DeliveryStatus);

export interface LifecycleReplayCommand {
  readonly request: LifecycleHashRequest;
  readonly expectedVersion: number;
  readonly sourceVerified: boolean;
  readonly paymentVerified?: boolean;
  readonly evaluatedAt?: Date;
  readonly deliveryTerminated?: boolean;
  readonly receiptVerified?: boolean;
}

export interface LifecycleReplayTransactionResult {
  readonly replayed: boolean;
  readonly response: Prisma.JsonValue;
}

function matchesResponseOperation(
  result: Readonly<LifecyclePersistenceResult>,
  request: LifecycleHashRequest,
): boolean {
  switch (request.operation) {
    case 'CANCEL':
      return result.toStatus === 'CANCELLED' && result.historySource === 'KIOTVIET' &&
        result.reason === request.reason.trim();
    case 'PAYMENT_EXPIRED':
      return result.toStatus === 'CANCELLED' && result.historySource === 'SYSTEM';
    case 'DELIVERY_FAILED':
      return result.toStatus === 'SHIPPING' && result.deliveryStatus === 'FAILED';
    case 'DELIVERY_RETURNING':
      return result.toStatus === 'SHIPPING' && result.deliveryStatus === 'RETURNING';
    case 'DELIVERY_RETURN_RECEIVED':
      return result.toStatus === 'DELIVERY_UNSUCCESSFUL';
  }
}

@Injectable()
export class OrderLifecycleReplayTransactionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly replay: OrderLifecycleReplayService,
    private readonly orchestration: OrderLifecycleOrchestrationService,
  ) {}

  private validateCommand(
    command: Readonly<LifecycleReplayCommand>,
  ): void {
    if (
      command.sourceVerified !== true ||
      !Number.isInteger(command.expectedVersion) ||
      command.expectedVersion < 1 ||
      command.expectedVersion > 2_147_483_647
    ) {
      throw new BadRequestException(
        'Invalid verified lifecycle command.',
      );
    }

    if (
      command.request.operation === 'PAYMENT_EXPIRED' &&
      (
        command.paymentVerified !== true ||
        !(command.evaluatedAt instanceof Date) ||
        !Number.isFinite(command.evaluatedAt.getTime())
      )
    ) {
      throw new BadRequestException(
        'Payment expiry evidence is incomplete.',
      );
    }

    if (
      command.request.operation === 'DELIVERY_RETURN_RECEIVED' &&
      (
        command.deliveryTerminated !== true ||
        command.receiptVerified !== true
      )
    ) {
      throw new BadRequestException(
        'Delivery return evidence is incomplete.',
      );
    }
  }

  private async dispatch(
    tx: Prisma.TransactionClient,
    command: Readonly<LifecycleReplayCommand>,
  ): Promise<LifecycleOrchestrationResult> {
    const request = command.request;

    switch (request.operation) {
      case 'CANCEL':
        return this.orchestration.cancel(
          tx,
          request.orderId,
          command.expectedVersion,
          {
            source: 'KIOTVIET',
            verified: true,
            reason: request.reason.trim(),
          },
          request.disposition,
        );

      case 'PAYMENT_EXPIRED': {
        if (!command.evaluatedAt) {
          throw new BadRequestException(
            'Missing payment evaluation timestamp.',
          );
        }

        return this.orchestration.cancel(
          tx,
          request.orderId,
          command.expectedVersion,
          {
            source: 'PAYMENT_EXPIRED',
            verified: true,
            paymentOutcome: request.paymentOutcome,
            now: command.evaluatedAt,
          },
          request.disposition,
        );
      }

      case 'DELIVERY_FAILED':
      case 'DELIVERY_RETURNING':
        return this.orchestration.recordDeliveryFailure(
          tx,
          request.orderId,
          command.expectedVersion,
          {
            source: 'KIOTVIET',
            verified: true,
            kind:
              request.operation === 'DELIVERY_FAILED'
                ? 'FAILED'
                : 'RETURNING',
            occurredAt: request.occurredAt,
          },
        );

      case 'DELIVERY_RETURN_RECEIVED':
        return this.orchestration.finalizeDeliveryReturn(
          tx,
          {
            orderId: request.orderId,
            expectedVersion: command.expectedVersion,
            receiptId: request.receiptId,
            sourceDocumentId: request.sourceDocumentId,
            sourceVerified: true,
            deliveryTerminated: true,
            receiptVerified: true,
          },
        );
    }

    throw new BadRequestException(
      'Unsupported lifecycle operation.',
    );
  }

  private serialize(
    result: LifecycleOrchestrationResult,
    command: Readonly<LifecycleReplayCommand>,
  ): Prisma.InputJsonObject & Prisma.JsonObject {
    const transition = result.transition;

    if (
      transition.orderId !== command.request.orderId ||
      transition.previousVersion !==
        command.expectedVersion ||
      transition.version !==
        transition.previousVersion +
          (transition.changed ? 1 : 0)
    ) {
      throw new InternalServerErrorException(
        'Invalid lifecycle transaction result.',
      );
    }

    return {
      schemaVersion: 1,
      orderId: transition.orderId,
      operation: command.request.operation,
      changed: transition.changed,
      previousVersion: transition.previousVersion,
      version: transition.version,
      fromStatus: transition.fromStatus,
      toStatus: transition.toStatus,
      deliveryStatus: transition.deliveryStatus,
      reason: transition.reason,
      historySource: transition.historySource,
      requiresReturnReconciliation:
        transition.requiresReturnReconciliation,
      historyRecorded: result.historyRecorded,
      eventsRecorded: result.eventsRecorded,
      effects: {
        inventory: result.effects.inventory,
        promotion: result.effects.promotion,
        payment: result.effects.payment,
      },
    };
  }

  private validateResponse(
    response: Prisma.JsonValue,
    request: LifecycleHashRequest,
  ): void {
    const invalid = () => new InternalServerErrorException(
      'Invalid stored lifecycle response.',
    );
    if (!response || typeof response !== 'object' || Array.isArray(response)) {
      throw invalid();
    }
    const r = response;
    if (
      r.schemaVersion !== 1 || r.orderId !== request.orderId ||
      r.operation !== request.operation || typeof r.changed !== 'boolean' ||
      typeof r.previousVersion !== 'number' || typeof r.version !== 'number' ||
      typeof r.fromStatus !== 'string' || typeof r.toStatus !== 'string' ||
      typeof r.deliveryStatus !== 'string' ||
      !deliveryStatuses.includes(r.deliveryStatus) ||
      (r.reason !== null && typeof r.reason !== 'string') ||
      (r.historySource !== 'KIOTVIET' && r.historySource !== 'SYSTEM') ||
      typeof r.requiresReturnReconciliation !== 'boolean' ||
      typeof r.historyRecorded !== 'boolean' || typeof r.eventsRecorded !== 'number'
    ) {
      throw invalid();
    }
    const transition = {
      orderId: request.orderId,
      changed: r.changed,
      previousVersion: r.previousVersion,
      version: r.version,
      fromStatus: r.fromStatus,
      toStatus: r.toStatus,
      deliveryStatus: r.deliveryStatus as DeliveryStatus,
      reason: r.reason,
      historySource: r.historySource as 'KIOTVIET' | 'SYSTEM',
      requiresReturnReconciliation: r.requiresReturnReconciliation,
    };
    const events = buildOrderLifecycleEvents(transition);
    if (
      r.eventsRecorded !== events.length ||
      r.historyRecorded !== (r.changed && r.fromStatus !== r.toStatus)
    ) {
      throw invalid();
    }
    if (!matchesResponseOperation(transition, request)) {
      throw invalid();
    }
    const effects = evaluateLifecycleEffects(
      transition,
      request.operation === 'CANCEL' || request.operation === 'PAYMENT_EXPIRED'
        ? request.disposition : 'VERIFIED_KIOTVIET',
    );
    const actual = r.effects;
    if (!actual || typeof actual !== 'object' || Array.isArray(actual) ||
        actual.inventory !== effects.inventory || actual.promotion !== effects.promotion ||
        actual.payment !== effects.payment) {
      throw invalid();
    }
  }

  async execute(
    command: Readonly<LifecycleReplayCommand>,
  ): Promise<LifecycleReplayTransactionResult> {
    this.validateCommand(command);

    // Snapshot supported command fields before waiting
    // for a database connection.
    buildLifecycleRequestHash(command.request);
    const incoming = command.request;
    const request: LifecycleHashRequest =
      incoming.operation === 'DELIVERY_FAILED' ||
      incoming.operation === 'DELIVERY_RETURNING'
        ? {
            ...incoming,
            occurredAt: new Date(incoming.occurredAt),
          }
        : { ...incoming };

    const snapshot: LifecycleReplayCommand = {
      ...command,
      request,
      evaluatedAt: command.evaluatedAt
        ? new Date(command.evaluatedAt)
        : undefined,
    };

    const identity = buildLifecycleEventIdentity({
      orderId: request.orderId,
      source:
        request.operation === 'PAYMENT_EXPIRED'
          ? 'PAYMENT'
          : 'KIOTVIET',
      sourceEventId: request.sourceEventId,
      operation: request.operation,
    });

    const requestHash =
      buildLifecycleRequestHash(request);

    return await this.prisma.$transaction(
      async tx => {
        const claim = await this.replay.claim(
          tx,
          identity,
          requestHash,
        );

        if (claim.kind === 'REPLAY') {
          const response = claim.response;

          this.validateResponse(response, request);

          return {
            replayed: true,
            response,
          };
        }

        const result = await this.dispatch(
          tx,
          snapshot,
        );

        const response = this.serialize(
          result,
          snapshot,
        );

        this.validateResponse(response, request);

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
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5000,
        timeout: 15000,
      },
    );
  }
}
