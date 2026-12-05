import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  buildLifecycleRequestHash,
  type LifecycleHashRequest,
} from './order-lifecycle-request-hash';

import type {
  LifecycleReplayCommand,
} from './order-lifecycle-replay-transaction.service';

export interface LifecycleVerificationQuery {
  readonly orderId: number;
  readonly expectedVersion: number;
  readonly sourceEventId: string;
}

export type TrustedLifecycleEvidence =
  | {
      readonly source: 'PAYMENT';
      readonly request: Extract<
        LifecycleHashRequest,
        { operation: 'PAYMENT_EXPIRED' }
      >;
      readonly expectedVersion: number;
      readonly evaluatedAt: Date;
    }
  | {
      readonly source: 'KIOTVIET';
      readonly request: Exclude<
        LifecycleHashRequest,
        { operation: 'PAYMENT_EXPIRED' }
      >;
      readonly expectedVersion: number;
      readonly deliveryTerminated?: boolean;
      readonly receiptVerified?: boolean;
    };

/**
 * Integration port for M07/M08.
 *
 * Only a trusted infrastructure provider may implement this port.
 * Never bind it directly to HTTP request bodies or caller flags.
 *
 * Provider must establish event authenticity, order ownership,
 * payment finality or delivery evidence before returning evidence.
 *
 * The current implementation intentionally fails closed.
 */
@Injectable()
export class OrderLifecycleEvidenceProvider {
  verify(
    query: Readonly<LifecycleVerificationQuery>,
  ): Promise<TrustedLifecycleEvidence> {
    void query;

    return Promise.reject(
      new ServiceUnavailableException(
        'Trusted lifecycle evidence provider is unavailable.',
      ),
    );
  }
}

/**
 * Internal command preparation boundary.
 *
 * Local eligibility and source inspection remain mandatory
 * within the eventual transaction owner.
 *
 * This service performs no writes and does not execute transitions.
 */
@Injectable()
export class OrderLifecycleVerificationService {
  constructor(
    private readonly evidence: OrderLifecycleEvidenceProvider,
  ) {}

  async prepare(
    query: Readonly<LifecycleVerificationQuery>,
  ): Promise<LifecycleReplayCommand> {
    const validInt = (value: number): boolean =>
      Number.isInteger(value) &&
      value >= 1 &&
      value <= 2_147_483_647;

    if (
      !validInt(query.orderId) ||
      !validInt(query.expectedVersion) ||
      typeof query.sourceEventId !== 'string' ||
      query.sourceEventId.length < 1 ||
      query.sourceEventId.length > 128 ||
      /[^\x21-\x7e]/.test(query.sourceEventId)
    ) {
      throw new BadRequestException(
        'Invalid lifecycle verification query.',
      );
    }

    const input = {
      orderId: query.orderId,
      expectedVersion: query.expectedVersion,
      sourceEventId: query.sourceEventId,
    };

    const verified = await this.evidence.verify({
      ...input,
    });

    if (
      !verified ||
      !verified.request ||
      verified.request.orderId !== input.orderId ||
      verified.request.sourceEventId !== input.sourceEventId ||
      verified.expectedVersion !== input.expectedVersion
    ) {
      throw new ConflictException(
        'Verified evidence does not match the lifecycle request.',
      );
    }

    const request = verified.request;

    buildLifecycleRequestHash(request);

    if (verified.source === 'PAYMENT') {
      if (
        request.operation !== 'PAYMENT_EXPIRED' ||
        !(verified.evaluatedAt instanceof Date) ||
        !Number.isFinite(verified.evaluatedAt.getTime()) ||
        verified.evaluatedAt.getTime() > Date.now()
      ) {
        throw new ConflictException(
          'Invalid trusted payment expiry evidence.',
        );
      }

      return {
        request: { ...request },
        expectedVersion: input.expectedVersion,
        sourceVerified: true,
        paymentVerified: true,
        evaluatedAt: new Date(
          verified.evaluatedAt.getTime(),
        ),
      };
    }

    if (verified.source !== 'KIOTVIET') {
      throw new ConflictException(
        'Unsupported trusted lifecycle source.',
      );
    }

    if (request.operation === 'CANCEL') {
      if (request.disposition !== 'VERIFIED_KIOTVIET') {
        throw new ConflictException(
          'Invalid KiotViet cancellation disposition.',
        );
      }

      return {
        request: { ...request },
        expectedVersion: input.expectedVersion,
        sourceVerified: true,
      };
    }

    if (
      request.operation === 'DELIVERY_FAILED' ||
      request.operation === 'DELIVERY_RETURNING'
    ) {
      if (request.occurredAt.getTime() > Date.now()) {
        throw new ConflictException(
          'Future delivery event is not supported.',
        );
      }

      return {
        request: {
          ...request,
          occurredAt: new Date(
            request.occurredAt.getTime(),
          ),
        },
        expectedVersion: input.expectedVersion,
        sourceVerified: true,
      };
    }

    if (request.operation === 'DELIVERY_RETURN_RECEIVED') {
      if (
        verified.deliveryTerminated !== true ||
        verified.receiptVerified !== true
      ) {
        throw new ConflictException(
          'Verified return evidence is incomplete.',
        );
      }

      return {
        request: { ...request },
        expectedVersion: input.expectedVersion,
        sourceVerified: true,
        deliveryTerminated: true,
        receiptVerified: true,
      };
    }

    throw new ConflictException(
      'Unsupported trusted lifecycle operation.',
    );
  }
}
