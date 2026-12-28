import { ConflictException, ServiceUnavailableException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import type { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import type { OrderLifecycleVerificationService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-verification.service";
import type { OrderLifecyclePaymentService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-payment.service";
import type { OrderLifecycleInventoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-inventory.service";
import type { OrderLifecyclePromotionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-promotion.service";
import type { OrderLifecycleOrchestrationService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-orchestration.service";
import type { OrderLifecycleReplayService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-replay.service";

import { OrderLifecyclePaymentTransactionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-payment-transaction.service";

describe("M06 payment expiry transaction integration", () => {
  const query = {
    orderId: 10,
    expectedVersion: 3,
    sourceEventId: "payment-event-10",
  };

  function fixture() {
    const tx = {} as Prisma.TransactionClient;

    const command = {
      request: {
        ...query,
        operation: "PAYMENT_EXPIRED",
        paymentOutcome: "NOT_COLLECTED",
        disposition: "VERIFIED_LOCAL_ONLY",
      },
      expectedVersion: 3,
      sourceVerified: true,
      paymentVerified: true,
      evaluatedAt: new Date("2026-12-01T12:00:00Z"),
    };

    const transition = {
      orderId: 10,
      previousVersion: 3,
      version: 4,
      changed: true,
      fromStatus: "AWAITING_PAYMENT",
      toStatus: "CANCELLED",
      deliveryStatus: "NOT_SHIPPED",
      reason: "Payment expired",
      historySource: "SYSTEM",
      requiresReturnReconciliation: false,
    };

    const prisma = {
      $transaction: jest.fn(
        async (work: (client: Prisma.TransactionClient) => Promise<unknown>) =>
          work(tx),
      ),
    };

    const verification = {
      prepare: jest.fn().mockResolvedValue(command),
    };

    const payment = {
      assertLocalExpiryEligibility: jest.fn().mockResolvedValue({
        outcome: "LOCAL_CHECKS_PASSED",
      }),
    };

    const replay = {
      claim: jest.fn().mockResolvedValue({
        kind: "CLAIMED",
        id: 1n,
      }),
      complete: jest.fn().mockResolvedValue(undefined),
    };

    const orchestration = {
      cancel: jest.fn().mockResolvedValue({
        transition,
        historyRecorded: true,
        eventsRecorded: 1,
        effects: {
          inventory: "LOCAL_RELEASE_ELIGIBLE",
          promotion: "CANCELLATION_REVIEW_REQUIRED",
          payment: "NONE",
        },
      }),
    };

    const inventory = {
      apply: jest.fn().mockResolvedValue({
        decision: "LOCAL_RELEASE_ELIGIBLE",
        movements: [{ replayed: false }],
      }),
    };

    const promotion = {
      apply: jest.fn().mockResolvedValue("BIRTHDAY_RELEASED"),
    };

    const service = new OrderLifecyclePaymentTransactionService(
      prisma as unknown as PrismaService,
      verification as unknown as OrderLifecycleVerificationService,
      payment as unknown as OrderLifecyclePaymentService,
      replay as unknown as OrderLifecycleReplayService,
      orchestration as unknown as OrderLifecycleOrchestrationService,
      inventory as unknown as OrderLifecycleInventoryService,
      promotion as unknown as OrderLifecyclePromotionService,
    );

    return {
      service,
      tx,
      command,
      transition,
      prisma,
      verification,
      payment,
      replay,
      orchestration,
      inventory,
      promotion,
    };
  }

  it("uses one transaction for all local effects", async () => {
    const f = fixture();

    const result = await f.service.execute(query);

    expect(result.replayed).toBe(false);
    expect(f.prisma.$transaction).toHaveBeenCalledTimes(1);

    expect(f.payment.assertLocalExpiryEligibility).toHaveBeenCalledWith(
      f.tx,
      10,
      3,
      f.command.evaluatedAt,
    );

    expect(f.inventory.apply).toHaveBeenCalledWith(
      f.tx,
      f.transition,
      "VERIFIED_LOCAL_ONLY",
    );

    expect(f.promotion.apply).toHaveBeenCalledWith(
      f.tx,
      f.transition,
      "VERIFIED_LOCAL_ONLY",
    );

    expect(f.replay.complete).toHaveBeenCalledTimes(1);
  });

  it("executes claim, guards, transition and effects in order", async () => {
    const f = fixture();

    await f.service.execute(query);

    const order = [
      f.replay.claim.mock.invocationCallOrder[0],
      f.payment.assertLocalExpiryEligibility.mock.invocationCallOrder[0],
      f.orchestration.cancel.mock.invocationCallOrder[0],
      f.inventory.apply.mock.invocationCallOrder[0],
      f.promotion.apply.mock.invocationCallOrder[0],
      f.replay.complete.mock.invocationCallOrder[0],
    ];

    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("does not start a transaction when evidence is unavailable", async () => {
    const f = fixture();

    f.verification.prepare.mockRejectedValue(new ServiceUnavailableException());

    await expect(f.service.execute(query)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects an unverified payment command", async () => {
    const f = fixture();

    f.command.paymentVerified = false;

    await expect(f.service.execute(query)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("blocks unknown source disposition", async () => {
    const f = fixture();

    f.command.request.disposition = "UNKNOWN";

    await expect(f.service.execute(query)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("blocks KiotViet disposition", async () => {
    const f = fixture();

    f.command.request.disposition = "VERIFIED_KIOTVIET";

    await expect(f.service.execute(query)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("replays a completed result without repeating effects", async () => {
    const f = fixture();
    const first = await f.service.execute(query);

    jest.clearAllMocks();

    f.replay.claim.mockResolvedValue({
      kind: "REPLAY",
      response: first.response,
    });

    await expect(f.service.execute(query)).resolves.toEqual({
      replayed: true,
      response: first.response,
    });

    expect(f.payment.assertLocalExpiryEligibility).not.toHaveBeenCalled();
    expect(f.orchestration.cancel).not.toHaveBeenCalled();
    expect(f.inventory.apply).not.toHaveBeenCalled();
    expect(f.promotion.apply).not.toHaveBeenCalled();
    expect(f.replay.complete).not.toHaveBeenCalled();
  });

  it("rejects a legacy replay response without repeating effects", async () => {
    const f = fixture();

    f.replay.claim.mockResolvedValue({
      kind: "REPLAY",
      response: {
        schemaVersion: 1,
        orderId: 10,
        operation: "PAYMENT_EXPIRED",
      },
    });

    await expect(f.service.execute(query)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(f.inventory.apply).not.toHaveBeenCalled();
    expect(f.replay.complete).not.toHaveBeenCalled();
  });

  it("stops before cancellation when local payment is ineligible", async () => {
    const f = fixture();

    f.payment.assertLocalExpiryEligibility.mockRejectedValue(
      new ConflictException(),
    );

    await expect(f.service.execute(query)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(f.orchestration.cancel).not.toHaveBeenCalled();
    expect(f.replay.complete).not.toHaveBeenCalled();
  });

  it("rejects an unexpected transition before applying inventory", async () => {
    const f = fixture();

    f.transition.version = 99;

    await expect(f.service.execute(query)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(f.inventory.apply).not.toHaveBeenCalled();
    expect(f.replay.complete).not.toHaveBeenCalled();
  });

  it("propagates inventory failures and does not complete replay", async () => {
    const f = fixture();
    const failure = new Error("Inventory failed");

    f.inventory.apply.mockRejectedValue(failure);

    await expect(f.service.execute(query)).rejects.toBe(failure);

    expect(f.promotion.apply).not.toHaveBeenCalled();
    expect(f.replay.complete).not.toHaveBeenCalled();
  });

  it("rejects an empty inventory release result", async () => {
    const f = fixture();

    f.inventory.apply.mockResolvedValue({
      decision: "LOCAL_RELEASE_ELIGIBLE",
      movements: [],
    });

    await expect(f.service.execute(query)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(f.promotion.apply).not.toHaveBeenCalled();
    expect(f.replay.complete).not.toHaveBeenCalled();
  });

  it("propagates promotion failures and does not complete replay", async () => {
    const f = fixture();
    const failure = new Error("Promotion failed");

    f.promotion.apply.mockRejectedValue(failure);

    await expect(f.service.execute(query)).rejects.toBe(failure);

    expect(f.replay.complete).not.toHaveBeenCalled();
  });

  it("propagates replay completion failures", async () => {
    const f = fixture();
    const failure = new Error("Replay completion failed");

    f.replay.complete.mockRejectedValue(failure);

    await expect(f.service.execute(query)).rejects.toBe(failure);
  });
});
