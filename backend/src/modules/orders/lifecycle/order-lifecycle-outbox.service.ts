import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { LifecyclePersistenceResult } from './order-lifecycle-persistence.service';
import { buildOrderLifecycleEvents } from './order-lifecycle-event.contract';

/** Call once after a successful guarded transition in the same transaction.
 * The surrounding transaction must enforce replay protection.
 */
@Injectable()
export class OrderLifecycleOutboxService {
  async record(
    tx: Prisma.TransactionClient,
    result: Readonly<LifecyclePersistenceResult>,
  ): Promise<number> {
    const events = buildOrderLifecycleEvents(result);
    for (const event of events) {
      await tx.eventOutbox.create({
        data: {
          eventType: event.eventType,
          aggregateType: event.aggregateType,
          aggregateId: event.aggregateId,
          payload: { ...event.payload },
        },
      });
    }
    return events.length;
  }
}
