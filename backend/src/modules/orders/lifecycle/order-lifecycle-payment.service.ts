import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export interface LocalPaymentEligibility {
  readonly orderId: number;
  readonly version: number;
  readonly outcome: 'LOCAL_CHECKS_PASSED';
  readonly requiresSourceVerification: true;
}

/**
 * Local consistency guard only.
 * Never treats local database state as authoritative provider evidence.
 *
 * Caller must own the transaction. All payment writers must coordinate
 * using the same order locking protocol before production activation.
 */
@Injectable()
export class OrderLifecyclePaymentService {
  async assertLocalExpiryEligibility(
    tx: Prisma.TransactionClient,
    orderId: number,
    expectedVersion: number,
    evaluatedAt: Date,
  ): Promise<LocalPaymentEligibility> {
    const validInt = (value: number): boolean =>
      Number.isInteger(value) &&
      value > 0 &&
      value <= 2_147_483_647;

    if (
      !validInt(orderId) ||
      !validInt(expectedVersion) ||
      !(evaluatedAt instanceof Date) ||
      !Number.isFinite(evaluatedAt.getTime()) ||
      evaluatedAt.getTime() > Date.now()
    ) {
      throw new BadRequestException(
        'Invalid payment eligibility request.',
      );
    }

    const evaluationTime = evaluatedAt.getTime();

    const locked = await tx.$queryRaw<Array<{ id: number }>>`
      SELECT id
      FROM orders
      WHERE id = ${orderId}
      FOR UPDATE
    `;

    if (locked.length !== 1 || locked[0].id !== orderId) {
      throw new NotFoundException('Order not found.');
    }

    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        version: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        paymentExpiresAt: true,
        deliveryStatus: true,
        deliveredAt: true,
        paymentSummary: {
          select: {
            status: true,
            paidAmount: true,
            refundedAmount: true,
            reservedRefundAmount: true,
          },
        },
      },
    });

    if (!order || order.id !== orderId) {
      throw new NotFoundException('Order not found.');
    }

    if (order.version !== expectedVersion) {
      throw new ConflictException('Order version changed.');
    }

    if (
      order.status !== 'AWAITING_PAYMENT' ||
      order.paymentMethod !== 'MOMO' ||
      order.paymentStatus !== 'UNPAID' ||
      order.deliveryStatus !== 'NOT_SHIPPED' ||
      order.deliveredAt !== null ||
      !(order.paymentExpiresAt instanceof Date) ||
      !Number.isFinite(order.paymentExpiresAt.getTime()) ||
      order.paymentExpiresAt.getTime() > evaluationTime
    ) {
      throw new ConflictException(
        'Order is not locally eligible for payment expiry.',
      );
    }

    const summary = order.paymentSummary;

    if (
      summary &&
      (
        summary.status !== 'UNPAID' ||
        !summary.paidAmount.isZero() ||
        !summary.refundedAmount.isZero() ||
        !summary.reservedRefundAmount.isZero()
      )
    ) {
      throw new ConflictException(
        'Payment summary requires reconciliation.',
      );
    }

    const unresolved = await tx.payment.count({
      where: {
        orderId,
        OR: [
          { status: { notIn: ['FAILED', 'EXPIRED'] } },
          { paidAt: { not: null } },
          { verifiedAt: null },
          { refundedAmount: { not: 0 } },
          { reservedRefundAmount: { not: 0 } },
          { method: { not: 'MOMO' } },
        ],
      },
    });

    if (unresolved !== 0) {
      throw new ConflictException(
        'Unresolved or inconsistent payment attempts.',
      );
    }

    const openCases = await tx.paymentReconciliationCase.count({
      where: {
        payment: { orderId },
        status: 'OPEN',
      },
    });

    if (openCases !== 0) {
      throw new ConflictException(
        'Payment reconciliation is incomplete.',
      );
    }

    return {
      orderId,
      version: order.version,
      outcome: 'LOCAL_CHECKS_PASSED',
      requiresSourceVerification: true,
    };
  }
}
