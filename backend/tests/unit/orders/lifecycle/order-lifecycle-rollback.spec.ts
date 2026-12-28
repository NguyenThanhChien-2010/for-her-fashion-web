import { DeliveryStatus, type Prisma } from "@prisma/client";
import type { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import { OrderLifecyclePersistenceService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-persistence.service";
import { OrderLifecycleHistoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-history.service";
import { OrderDeliveryReceiptService } from "../../../../src/modules/orders/lifecycle/order-delivery-receipt.service";
import { OrderDeliveryReturnService } from "../../../../src/modules/orders/lifecycle/order-delivery-return.service";
import { OrderLifecycleOutboxService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-outbox.service";
import { OrderLifecycleOrchestrationService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-orchestration.service";
import { OrderLifecycleReplayService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-replay.service";
import {
  OrderLifecycleReplayTransactionService,
  type LifecycleReplayCommand,
} from "../../../../src/modules/orders/lifecycle/order-lifecycle-replay-transaction.service";

const command: LifecycleReplayCommand = {
  expectedVersion: 3,
  sourceVerified: true,
  request: {
    orderId: 1,
    sourceEventId: "KV-ROLLBACK-001",
    operation: "CANCEL",
    reason: "Verified cancellation",
    disposition: "VERIFIED_KIOTVIET",
  },
};

const stages = [
  "claim",
  "order",
  "history",
  "outbox1",
  "outbox2",
  "complete",
] as const;
type Stage = (typeof stages)[number];

function harness(failAt?: Stage | "commit") {
  const attempted: Stage[] = [];
  const committed: Stage[] = [];
  const failure = new Error(`Injected failure: ${failAt}`);
  const write = (stage: Stage) => {
    attempted.push(stage);
    if (stage === failAt) throw failure;
  };
  let outboxCount = 0;
  const tx = {
    idempotencyKey: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(() => {
        write("claim");
        return Promise.resolve({ id: 7n });
      }),
      updateMany: jest.fn().mockImplementation(() => {
        write("complete");
        return Promise.resolve({ count: 1 });
      }),
    },
    order: {
      findUnique: jest.fn().mockResolvedValue({
        id: 1,
        version: 3,
        status: "AWAITING_CONFIRMATION",
        deliveryStatus: DeliveryStatus.NOT_SHIPPED,
        paymentMethod: "COD",
        paymentStatus: "UNPAID",
        paymentExpiresAt: null,
        deliveredAt: null,
        deliveryUnsuccessfulAt: null,
        cancelReason: null,
        updatedAt: new Date("2026-12-01T09:00:00Z"),
      }),
      updateMany: jest.fn().mockImplementation(() => {
        write("order");
        return Promise.resolve({ count: 1 });
      }),
    },
    orderStatusHistory: {
      create: jest.fn().mockImplementation(() => {
        write("history");
        return Promise.resolve({ id: 1 });
      }),
    },
    eventOutbox: {
      create: jest.fn().mockImplementation(() => {
        outboxCount += 1;
        write(outboxCount === 1 ? "outbox1" : "outbox2");
        return Promise.resolve({ id: BigInt(outboxCount) });
      }),
    },
  };
  const transaction = jest
    .fn()
    .mockImplementation(
      async (
        operation: (client: Prisma.TransactionClient) => Promise<unknown>,
      ) => {
        const result = await operation(
          tx as unknown as Prisma.TransactionClient,
        );
        if (failAt === "commit") throw failure;
        committed.push(...attempted);
        return result;
      },
    );
  const prisma = { $transaction: transaction } as unknown as PrismaService;
  const persistence = new OrderLifecyclePersistenceService();
  const history = new OrderLifecycleHistoryService();
  const returns = new OrderDeliveryReturnService(
    new OrderDeliveryReceiptService(),
    persistence,
    history,
  );
  const orchestration = new OrderLifecycleOrchestrationService(
    persistence,
    history,
    returns,
    new OrderLifecycleOutboxService(),
  );
  const service = new OrderLifecycleReplayTransactionService(
    prisma,
    new OrderLifecycleReplayService(),
    orchestration,
  );
  return { service, tx, transaction, attempted, committed, failure };
}

describe("M06 lifecycle rollback propagation through real services", () => {
  it("completes every write in order on success", async () => {
    const h = harness();
    const result = await h.service.execute(command);
    expect(result.replayed).toBe(false);
    expect(result.response).toMatchObject({
      orderId: 1,
      version: 4,
      toStatus: "CANCELLED",
      eventsRecorded: 2,
    });
    expect(h.attempted).toEqual(stages);
    expect(h.committed).toEqual(stages);
    expect(h.transaction).toHaveBeenCalledTimes(1);
  });

  it.each(stages)(
    "propagates failure at %s and stops later writes",
    async (stage) => {
      const h = harness(stage);
      await expect(h.service.execute(command)).rejects.toBe(h.failure);
      expect(h.attempted).toEqual(stages.slice(0, stages.indexOf(stage) + 1));
      expect(h.committed).toEqual([]);
      expect(h.transaction).toHaveBeenCalledTimes(1);
    },
  );

  it("does not return success on simulated commit failure", async () => {
    const h = harness("commit");
    await expect(h.service.execute(command)).rejects.toBe(h.failure);
    expect(h.attempted).toEqual(stages);
    expect(h.committed).toEqual([]);
  });
});
