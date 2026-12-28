import { BadRequestException, ConflictException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import {
  OrderKiotVietStatusService,
  type VerifiedKiotVietStatusDetails,
} from "../../../../src/modules/orders/lifecycle/order-kiotviet-status.service";
import { OrderDeliveryReturnService } from "../../../../src/modules/orders/lifecycle/order-delivery-return.service";
import { OrderDeliveryReceiptService } from "../../../../src/modules/orders/lifecycle/order-delivery-receipt.service";
import { OrderLifecycleHistoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-history.service";
import { OrderLifecycleKiotVietSourceService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-kiotviet-source.service";
import { OrderLifecycleOutboxService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-outbox.service";
import { OrderLifecyclePersistenceService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-persistence.service";

describe("OrderKiotVietStatusService", () => {
  const history = new OrderLifecycleHistoryService();
  const persistence = new OrderLifecyclePersistenceService();
  const service = new OrderKiotVietStatusService(
    new OrderLifecycleKiotVietSourceService(),
    persistence,
    history,
    new OrderLifecycleOutboxService(),
    new OrderDeliveryReturnService(
      new OrderDeliveryReceiptService(),
      persistence,
      history,
    ),
  );

  function setup(from = "SHIPPING", to = "DELIVERED") {
    const snapshot = {
      id: 42,
      code: "DH42",
      branchId: 12,
      status: 4,
      statusValue: "source status",
      purchaseDate: "2024-01-01T00:00:00Z",
      modifiedDate: "2024-01-02T01:00:00Z",
      total: 100_000,
      totalPayment: 0,
    };
    const order = {
      id: 123,
      version: 7,
      status: from,
      deliveryStatus: from === "SHIPPING" ? "IN_TRANSIT" : "NOT_SHIPPED",
      paymentMethod: "COD",
      paymentStatus: "UNPAID",
      paymentExpiresAt: null,
      deliveredAt: null,
      deliveryUnsuccessfulAt: null,
      cancelReason: null,
      updatedAt: new Date("2024-01-01T00:00:00Z"),
    };
    const link = {
      orderId: 123,
      kiotvietOrderId: "42",
      kiotvietCode: "DH42",
      lastKvStatus: "previous",
      lastSourceModifiedAt: new Date("2024-01-01T00:00:00Z"),
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: order.id }]),
      order: {
        findUnique: jest.fn().mockResolvedValue(order),
        findUniqueOrThrow: jest.fn().mockResolvedValue(order),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      kiotvietOrderLink: {
        findUnique: jest.fn().mockResolvedValue(link),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      kiotvietStatusMapping: {
        findFirst: jest.fn().mockResolvedValue({
          isActive: true,
          kiotvietStatus: snapshot.statusValue,
          orderStatus: to,
        }),
      },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      eventOutbox: { create: jest.fn().mockResolvedValue({}) },
    };
    return {
      tx,
      snapshot,
      order,
      link,
      apply: (details?: VerifiedKiotVietStatusDetails) =>
        service.apply(
          tx as unknown as Prisma.TransactionClient,
          order.id,
          12,
          snapshot,
          details,
        ),
    };
  }

  it("persists the delivery date, history and both events without marking COD paid", async () => {
    const { tx, apply, snapshot } = setup();
    await expect(apply()).resolves.toBe("UPDATED");

    expect(tx.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: "DELIVERED",
          deliveryStatus: "DELIVERED",
          deliveredAt: new Date(snapshot.modifiedDate),
          version: { increment: 1 },
        },
      }),
    );
    expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
      data: {
        orderId: 123,
        fromStatus: "SHIPPING",
        toStatus: "DELIVERED",
        source: "KIOTVIET",
        actorId: null,
        note: null,
      },
    });
    expect(tx.eventOutbox.create).toHaveBeenCalledTimes(2);
    expect(tx.eventOutbox.create).toHaveBeenNthCalledWith(2, {
      data: expect.objectContaining({
        eventType: "OrderDelivered",
        payload: expect.objectContaining({
          deliveredAt: new Date(snapshot.modifiedDate).toISOString(),
        }),
      }),
    });
    expect(tx.kiotvietOrderLink.updateMany).toHaveBeenCalledTimes(1);
  });

  it("records a verified forward jump without creating intermediate history", async () => {
    const { tx, apply } = setup("CONFIRMED", "SHIPPING");
    await expect(apply()).resolves.toBe("UPDATED");
    expect(tx.orderStatusHistory.create).toHaveBeenCalledTimes(1);
    expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        fromStatus: "CONFIRMED",
        toStatus: "SHIPPING",
        note: expect.any(String),
      }),
    });
    expect(tx.eventOutbox.create).toHaveBeenCalledTimes(1);
  });

  it("skips a duplicate source snapshot without creating another event", async () => {
    const { tx, apply, snapshot, link } = setup();
    link.lastSourceModifiedAt = new Date(snapshot.modifiedDate);
    link.lastKvStatus = snapshot.statusValue;
    await expect(apply()).resolves.toBe("STALE");
    expect(tx.eventOutbox.create).not.toHaveBeenCalled();
    expect(tx.kiotvietOrderLink.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ["SHIPPING", "CONFIRMED"],
    ["SHIPPING", "DELIVERY_UNSUCCESSFUL"],
  ])(
    "rejects %s to %s without advancing the source watermark",
    async (from, to) => {
      const { tx, apply } = setup(from, to);
      await expect(apply()).rejects.toBeInstanceOf(ConflictException);
      expect(tx.order.updateMany).not.toHaveBeenCalled();
      expect(tx.kiotvietOrderLink.updateMany).not.toHaveBeenCalled();
    },
  );

  it("does not acknowledge the source when writing the outbox fails", async () => {
    const { tx, apply } = setup();
    const error = new Error("Outbox write failed");
    tx.eventOutbox.create.mockRejectedValueOnce(error);

    await expect(apply()).rejects.toBe(error);
    expect(tx.kiotvietOrderLink.updateMany).not.toHaveBeenCalled();
  });

  it("records a verified failed delivery separately while the order remains shipping", async () => {
    const { tx, apply } = setup("SHIPPING", "SHIPPING");
    await expect(apply({ kind: "FAILED" })).resolves.toBe("UPDATED");
    expect(tx.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: "SHIPPING",
          deliveryStatus: "FAILED",
          deliveryUnsuccessfulAt: null,
          version: { increment: 1 },
        },
      }),
    );
    expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
    expect(tx.eventOutbox.create).not.toHaveBeenCalled();
  });

  it("rejects progression of an unpaid MoMo order", async () => {
    const { tx, order, apply } = setup("AWAITING_CONFIRMATION", "CONFIRMED");
    order.paymentMethod = "MOMO";
    await expect(apply()).rejects.toBeInstanceOf(ConflictException);
    expect(tx.order.updateMany).not.toHaveBeenCalled();
  });

  it("requires the source cancellation reason before changing an eligible order", async () => {
    const { tx, apply } = setup("CONFIRMED", "CANCELLED");
    await expect(apply()).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.kiotvietOrderLink.updateMany).not.toHaveBeenCalled();

    await expect(
      apply({ kind: "CANCELLED", reason: "Client requested cancellation" }),
    ).resolves.toBe("UPDATED");
    expect(tx.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: "CANCELLED",
          cancelReason: "Client requested cancellation",
          version: { increment: 1 },
        },
      }),
    );
    expect(tx.eventOutbox.create).toHaveBeenCalledTimes(2);
  });
});
