import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DeliveryStatus, Prisma } from '@prisma/client';

import {
  evaluateOrderCancellation,
  type CancellationEvidence,
} from './order-cancellation.rules';

import {
  evaluateDeliveryFailure,
  type DeliveryFailureEvidence,
} from './order-delivery-failure.rules';

import { kiotVietProgressDeliveryStatus, kiotVietProgressSteps } from './order-kiotviet-progress.rules';

export const lifecycleOrderSelect = {
  id: true,
  version: true,
  status: true,
  deliveryStatus: true,
  paymentMethod: true,
  paymentStatus: true,
  paymentExpiresAt: true,
  deliveredAt: true,
  deliveryUnsuccessfulAt: true,
  cancelReason: true,
  updatedAt: true,
} satisfies Prisma.OrderSelect;

export type LifecycleOrder = Prisma.OrderGetPayload<{
  select: typeof lifecycleOrderSelect;
}>;

export interface LifecyclePersistenceResult {
  readonly changed: boolean;
  readonly orderId: number;
  readonly previousVersion: number;
  readonly version: number;
  readonly fromStatus: string;
  readonly toStatus: string;
  readonly deliveryStatus: DeliveryStatus;
  readonly deliveredAt?: Date;
  readonly reason: string | null;
  readonly historySource: 'KIOTVIET' | 'SYSTEM';
  readonly requiresReturnReconciliation: boolean;
}

function assertPositiveInt32(value: number): void {
  if (
    !Number.isInteger(value) ||
    value < 1 ||
    value > 2_147_483_647
  ) {
    throw new BadRequestException(
      'Invalid order ID or version.',
    );
  }
}

@Injectable()
export class OrderLifecyclePersistenceService {
  private async load(
    tx: Prisma.TransactionClient,
    orderId: number,
    expectedVersion: number,
  ): Promise<LifecycleOrder> {
    assertPositiveInt32(orderId);
    assertPositiveInt32(expectedVersion);

    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: lifecycleOrderSelect,
    });

    if (order?.id !== orderId) {
      throw new NotFoundException('Order not found.');
    }

    if (order.version !== expectedVersion) {
      throw new ConflictException('Order version changed.');
    }

    return order;
  }

  private async persist(
    tx: Prisma.TransactionClient,
    order: LifecycleOrder,
    data: Prisma.OrderUpdateManyMutationInput,
  ): Promise<void> {
    if (order.version >= 2_147_483_647) {
      throw new ConflictException('Order version exhausted.');
    }

    const result = await tx.order.updateMany({
      where: {
        id: order.id,
        version: order.version,
        status: order.status,
        deliveryStatus: order.deliveryStatus,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        paymentExpiresAt: order.paymentExpiresAt,
        deliveredAt: order.deliveredAt,
        deliveryUnsuccessfulAt:
          order.deliveryUnsuccessfulAt,
        cancelReason: order.cancelReason,
        updatedAt: order.updatedAt,
      },
      data: {
        ...data,
        version: { increment: 1 },
      },
    });

    if (result.count !== 1) {
      throw new ConflictException(
        'Order changed concurrently.',
      );
    }
  }

  async applyKiotVietProgress(
    tx: Prisma.TransactionClient,
    order: Readonly<LifecycleOrder>,
    status: string,
    sourceModifiedAt: Date,
  ): Promise<LifecyclePersistenceResult> {
    const steps = kiotVietProgressSteps(order.status, status);
    if (steps < 1 || order.deliveredAt !== null || order.deliveryUnsuccessfulAt !== null) {
      throw new ConflictException('Order status does not permit KiotViet progression.');
    }

    if (order.paymentMethod === 'MOMO' && order.paymentStatus !== 'PAID') {
      throw new ConflictException('MoMo payment must be confirmed before order progression.');
    }

    const deliveryStatus = kiotVietProgressDeliveryStatus(status);
    if (order.deliveryStatus === 'RETURNING' || order.deliveryStatus === 'RETURNED' ||
        order.deliveryStatus === 'DELIVERED' || order.cancelReason !== null) {
      throw new ConflictException('Order requires delivery reconciliation.');
    }

    const deliveryTime = status === 'DELIVERED' ? { deliveredAt: sourceModifiedAt } : {};
    await this.persist(tx, order, { status, deliveryStatus, ...deliveryTime });

    return {
      changed: true,
      orderId: order.id,
      previousVersion: order.version,
      version: order.version + 1,
      fromStatus: order.status,
      toStatus: status,
      deliveryStatus,
      ...deliveryTime,
      reason: steps > 1 ? 'Tiến trạng thái sau khi đối soát trực tiếp từ KiotViet.' : null,
      historySource: 'KIOTVIET',
      requiresReturnReconciliation: false,
    };
  }

  async cancel(
    tx: Prisma.TransactionClient,
    orderId: number,
    expectedVersion: number,
    evidence: CancellationEvidence,
  ): Promise<LifecyclePersistenceResult> {
    const order = await this.load(
      tx,
      orderId,
      expectedVersion,
    );

    const decision = evaluateOrderCancellation(
      order,
      evidence,
    );

    if (
      Array.from(decision.reason).length > 255
    ) {
      throw new BadRequestException(
        'Cancellation reason is too long.',
      );
    }

    if (order.deliveryUnsuccessfulAt !== null) {
      throw new ConflictException(
        'Order has a previous delivery failure.',
      );
    }

    await this.persist(tx, order, {
      status: decision.status,
      cancelReason: decision.reason,
    });

    return {
      changed: true,
      orderId: order.id,
      previousVersion: order.version,
      version: order.version + 1,
      fromStatus: order.status,
      toStatus: decision.status,
      deliveryStatus: order.deliveryStatus,
      reason: decision.reason,
      historySource: decision.historySource,
      requiresReturnReconciliation: false,
    };
  }

  async recordDeliveryFailure(
    tx: Prisma.TransactionClient,
    orderId: number,
    expectedVersion: number,
    evidence: DeliveryFailureEvidence,
  ): Promise<LifecyclePersistenceResult> {
    const order = await this.load(
      tx,
      orderId,
      expectedVersion,
    );

    const decision = evaluateDeliveryFailure(
      order,
      evidence,
    );

    const deliveryStatus =
      DeliveryStatus[decision.deliveryStatus];

    const changed =
      order.status !== decision.status ||
      order.deliveryStatus !== deliveryStatus ||
      decision.deliveryUnsuccessfulAt !== null;

    if (changed) {
      await this.persist(tx, order, {
        status: decision.status,
        deliveryStatus,
        deliveryUnsuccessfulAt:
          decision.deliveryUnsuccessfulAt,
      });
    }

    return {
      changed,
      orderId: order.id,
      previousVersion: order.version,
      version: order.version + (changed ? 1 : 0),
      fromStatus: order.status,
      toStatus: decision.status,
      deliveryStatus,
      reason: null,
      historySource: decision.historySource,
      requiresReturnReconciliation:
        decision.requiresReturnReconciliation,
    };
  }
}
