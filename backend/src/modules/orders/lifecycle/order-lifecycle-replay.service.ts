
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';

import type {
  LifecycleEventIdentity,
} from './order-lifecycle-event.identity';

export type LifecycleReplayClaim =
  | {
      readonly kind: 'CLAIMED';
      readonly id: bigint;
    }
  | {
      readonly kind: 'REPLAY';
      readonly response: Prisma.JsonValue;
    };

@Injectable()
export class OrderLifecycleReplayService {
  private validate(
    identity: Readonly<LifecycleEventIdentity>,
    requestHash: string,
  ): void {
    if (
      identity.scope !== 'orders.lifecycle' ||
      !/^[1-9]\d{0,9}$/.test(identity.subjectKey) ||
      Number(identity.subjectKey) > 2_147_483_647 ||
      !/^[a-f0-9]{64}$/.test(identity.key) ||
      !/^[a-f0-9]{64}$/.test(requestHash)
    ) {
      throw new BadRequestException(
        'Invalid lifecycle replay identity.',
      );
    }
  }

  async claim(
    tx: Prisma.TransactionClient,
    identity: Readonly<LifecycleEventIdentity>,
    requestHash: string,
  ): Promise<LifecycleReplayClaim> {
    this.validate(identity, requestHash);

    const where = {
      subjectKey_scope_key: {
        subjectKey: identity.subjectKey,
        scope: identity.scope,
        key: identity.key,
      },
    };

    const existing =
      await tx.idempotencyKey.findUnique({ where });

    if (existing !== null) {
      if (existing.requestHash !== requestHash) {
        throw new ConflictException(
          'Lifecycle event identity reused with different content.',
        );
      }

      if (
        existing.state !== 'COMPLETED' ||
        existing.response === null ||
        existing.resourceId !== identity.subjectKey
      ) {
        throw new ConflictException(
          'Lifecycle event has no valid completed result.',
        );
      }

      return {
        kind: 'REPLAY',
        response: existing.response,
      };
    }

    try {
      const created = await tx.idempotencyKey.create({
        data: {
          subjectKey: identity.subjectKey,
          scope: identity.scope,
          key: identity.key,
          requestHash,
          state: 'PROCESSING',
          resourceId: identity.subjectKey,

          // Reserved long-lived lifecycle retention.
          // Never remove expired lifecycle records here.
          expiresAt: new Date(
            '9999-12-31T00:00:00.000Z',
          ),
        },
        select: {
          id: true,
        },
      });

      return {
        kind: 'CLAIMED',
        id: created.id,
      };
    } catch (error: unknown) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Concurrent lifecycle event; retry with the same identity.',
        );
      }

      throw error;
    }
  }

  async complete(
    tx: Prisma.TransactionClient,
    claimId: bigint,
    identity: Readonly<LifecycleEventIdentity>,
    requestHash: string,
    response: Prisma.InputJsonObject,
  ): Promise<void> {
    this.validate(identity, requestHash);

    if (
      typeof claimId !== 'bigint' ||
      claimId <= 0n ||
      response === null ||
      typeof response !== 'object' ||
      Array.isArray(response)
    ) {
      throw new BadRequestException(
        'Invalid lifecycle replay completion.',
      );
    }

    const updated = await tx.idempotencyKey.updateMany({
      where: {
        id: claimId,
        subjectKey: identity.subjectKey,
        scope: identity.scope,
        key: identity.key,
        requestHash,
        resourceId: identity.subjectKey,
        state: 'PROCESSING',
      },
      data: {
        state: 'COMPLETED',
        response,
      },
    });

    if (updated.count !== 1) {
      throw new ConflictException(
        'Lifecycle replay claim is no longer valid.',
      );
    }
  }
}
