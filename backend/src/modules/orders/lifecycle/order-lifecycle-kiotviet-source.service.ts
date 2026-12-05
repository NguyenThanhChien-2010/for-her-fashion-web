import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { KiotVietOrderSnapshot } from '../../kiotviet/kiotviet.types';

export interface KiotVietSourceInspection {
  readonly orderId: number;
  readonly sourceOrderId: string;
  readonly sourceModifiedAt: Date;
  readonly sourceStatus: string;
  readonly mappedOrderStatus: string;
  readonly outcome: 'STALE' | 'DUPLICATE' | 'CANDIDATE';
  readonly requiresTrustedVerification: true;
}

const supportedStatuses = [
  'AWAITING_PAYMENT',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'PREPARING',
  'SHIPPING',
  'DELIVERED',
  'CANCELLED',
  'DELIVERY_UNSUCCESSFUL',
] as const;

/**
 * Read-only source consistency guard.
 *
 * This does not authenticate a caller-supplied snapshot,
 * authorize a transition, or advance the source watermark.
 * The transaction owner must coordinate all source writers.
 */
@Injectable()
export class OrderLifecycleKiotVietSourceService {
  async inspect(
    tx: Prisma.TransactionClient,
    orderId: number,
    expectedBranchId: number,
    snapshot: Readonly<KiotVietOrderSnapshot>,
  ): Promise<KiotVietSourceInspection> {
    if (
      !Number.isInteger(orderId) ||
      orderId < 1 ||
      orderId > 2_147_483_647 ||
      !Number.isSafeInteger(expectedBranchId) ||
      expectedBranchId < 1 ||
      !snapshot ||
      !Number.isSafeInteger(snapshot.id) ||
      snapshot.id < 1 ||
      snapshot.branchId !== expectedBranchId ||
      !Number.isSafeInteger(snapshot.status) ||
      snapshot.status < 0 ||
      typeof snapshot.code !== 'string' ||
      snapshot.code.length < 1 ||
      snapshot.code.length > 64 ||
      snapshot.code.trim() !== snapshot.code ||
      typeof snapshot.statusValue !== 'string' ||
      snapshot.statusValue.length < 1 ||
      snapshot.statusValue.length > 40 ||
      snapshot.statusValue.trim() !== snapshot.statusValue
    ) {
      throw new BadRequestException(
        'Invalid KiotViet source identity.',
      );
    }

    const rawTimestamp = snapshot.modifiedDate;

    // Require an explicit timezone and a modification timestamp.
    // Never substitute local time or the creation timestamp.
    if (
      typeof rawTimestamp !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
        rawTimestamp,
      )
    ) {
      throw new BadRequestException(
        'Invalid source modification timestamp.',
      );
    }

    const year = Number(rawTimestamp.slice(0, 4));
    const month = Number(rawTimestamp.slice(5, 7));
    const day = Number(rawTimestamp.slice(8, 10));
    const hour = Number(rawTimestamp.slice(11, 13));
    const minute = Number(rawTimestamp.slice(14, 16));
    const second = Number(rawTimestamp.slice(17, 19));

    const leapYear =
      year % 4 === 0 &&
      (year % 100 !== 0 || year % 400 === 0);

    const monthDays = [
      31, leapYear ? 29 : 28, 31, 30, 31, 30,
      31, 31, 30, 31, 30, 31,
    ];

    const sourceModifiedAt = new Date(rawTimestamp);

    if (
      year < 1000 ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > monthDays[month - 1] ||
      hour > 23 ||
      minute > 59 ||
      second > 59 ||
      !Number.isFinite(sourceModifiedAt.getTime()) ||
      sourceModifiedAt.getTime() > Date.now()
    ) {
      throw new BadRequestException(
        'Invalid source modification timestamp.',
      );
    }

    const sourceOrderId = String(snapshot.id);
    const sourceCode = snapshot.code;
    const sourceStatus = snapshot.statusValue;

    const locked = await tx.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM orders
      WHERE id = ${orderId}
      FOR UPDATE
    `;

    if (locked.length !== 1 || locked[0].id !== orderId) {
      throw new NotFoundException('Order not found.');
    }

    const link = await tx.kiotvietOrderLink.findUnique({
      where: { orderId },
    });

    if (
      !link ||
      link.orderId !== orderId ||
      link.kiotvietOrderId !== sourceOrderId ||
      link.kiotvietCode !== sourceCode
    ) {
      throw new ConflictException(
        'KiotViet source does not match the order link.',
      );
    }

    const mapping = await tx.kiotvietStatusMapping.findFirst({
      where: {
        kiotvietStatus: sourceStatus,
        isActive: true,
      },
    });

    if (
      !mapping ||
      mapping.isActive !== true ||
      mapping.kiotvietStatus !== sourceStatus ||
      !supportedStatuses.some(
        status => status === mapping.orderStatus,
      )
    ) {
      throw new ConflictException(
        'KiotViet status mapping requires reconciliation.',
      );
    }

    let outcome: KiotVietSourceInspection['outcome'] =
      'CANDIDATE';

    const watermark = link.lastSourceModifiedAt;

    if (watermark !== null) {
      if (!Number.isFinite(watermark.getTime())) {
        throw new ConflictException(
          'Stored source watermark is invalid.',
        );
      }

      if (
        sourceModifiedAt.getTime() <
        watermark.getTime()
      ) {
        outcome = 'STALE';
      } else if (
        sourceModifiedAt.getTime() ===
        watermark.getTime()
      ) {
        if (link.lastKvStatus !== sourceStatus) {
          throw new ConflictException(
            'Conflicting source statuses at the same timestamp.',
          );
        }

        outcome = 'DUPLICATE';
      }
    }

    return {
      orderId,
      sourceOrderId,
      sourceModifiedAt,
      sourceStatus,
      mappedOrderStatus: mapping.orderStatus,
      outcome,
      requiresTrustedVerification: true,
    };
  }
}
