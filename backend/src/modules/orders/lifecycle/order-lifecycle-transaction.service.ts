
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import type {
  CancellationEvidence,
} from './order-cancellation.rules';

import type {
  DeliveryFailureEvidence,
} from './order-delivery-failure.rules';

import type {
  FinalizeDeliveryReturnCommand,
} from './order-delivery-return.service';

import type {
  InventorySourceDisposition,
} from './order-lifecycle-effects.policy';

import {
  OrderLifecycleOrchestrationService,
  type LifecycleOrchestrationResult,
} from './order-lifecycle-orchestration.service';

@Injectable()
export class OrderLifecycleTransactionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orchestration: OrderLifecycleOrchestrationService,
  ) {}

  private execute(
    operation: (
      tx: Prisma.TransactionClient,
    ) => Promise<LifecycleOrchestrationResult>,
  ): Promise<LifecycleOrchestrationResult> {
    return this.prisma.$transaction(
      operation,
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5000,
        timeout: 15000,
      },
    );
  }

  async cancel(
    orderId: number,
    expectedVersion: number,
    evidence: CancellationEvidence,
    disposition: InventorySourceDisposition,
  ): Promise<LifecycleOrchestrationResult> {
    return this.execute(tx =>
      this.orchestration.cancel(
        tx,
        orderId,
        expectedVersion,
        evidence,
        disposition,
      ),
    );
  }

  async recordDeliveryFailure(
    orderId: number,
    expectedVersion: number,
    evidence: DeliveryFailureEvidence,
  ): Promise<LifecycleOrchestrationResult> {
    return this.execute(tx =>
      this.orchestration.recordDeliveryFailure(
        tx,
        orderId,
        expectedVersion,
        evidence,
      ),
    );
  }

  async finalizeDeliveryReturn(
    command: Readonly<FinalizeDeliveryReturnCommand>,
  ): Promise<LifecycleOrchestrationResult> {
    return this.execute(tx =>
      this.orchestration.finalizeDeliveryReturn(
        tx,
        command,
      ),
    );
  }
}
