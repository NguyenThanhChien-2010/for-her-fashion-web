import { ConflictException, Injectable } from "@nestjs/common";

import type { Prisma } from "@prisma/client";

import type { KiotVietOrderSnapshot } from "../../kiotviet/kiotviet.types";
import { OrderDeliveryReturnService } from "./order-delivery-return.service";
import { OrderLifecycleHistoryService } from "./order-lifecycle-history.service";
import {
  type KiotVietSourceInspection,
  OrderLifecycleKiotVietSourceService,
} from "./order-lifecycle-kiotviet-source.service";
import { OrderLifecycleOutboxService } from "./order-lifecycle-outbox.service";
import {
  lifecycleOrderSelect,
  type LifecycleOrder,
  OrderLifecyclePersistenceService,
} from "./order-lifecycle-persistence.service";

export type VerifiedKiotVietStatusDetails =
  | { kind: "CANCELLED"; reason: string }
  | { kind: "FAILED" | "RETURNING" }
  | { kind: "RETURN_RECEIVED"; receiptId: number; sourceDocumentId: string };

const statusByDetailKind = {
  CANCELLED: "CANCELLED",
  FAILED: "SHIPPING",
  RETURNING: "SHIPPING",
  RETURN_RECEIVED: "DELIVERY_UNSUCCESSFUL",
} as const;

@Injectable()
export class OrderKiotVietStatusService {
  constructor(
    private readonly source: OrderLifecycleKiotVietSourceService,
    private readonly persistence: OrderLifecyclePersistenceService,
    private readonly history: OrderLifecycleHistoryService,
    private readonly outbox: OrderLifecycleOutboxService,
    private readonly deliveryReturn: OrderDeliveryReturnService,
  ) {}

  // Called only with a current snapshot fetched directly by the M08 adapter.
  async apply(
    tx: Prisma.TransactionClient,
    orderId: number,
    branchId: number,
    snapshot: Readonly<KiotVietOrderSnapshot>,
    details?: Readonly<VerifiedKiotVietStatusDetails>,
  ): Promise<"UPDATED" | "STALE"> {
    // Source inspection locks the order before checking the watermark and mapping.
    const source = await this.source.inspect(tx, orderId, branchId, snapshot);
    if (source.outcome !== "CANDIDATE") return "STALE";

    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: lifecycleOrderSelect,
    });

    await this.recordTransition(tx, order, source, details);

    const watermark = await tx.kiotvietOrderLink.updateMany({
      where: {
        orderId,
        kiotvietOrderId: source.sourceOrderId,
        kiotvietCode: snapshot.code,
        OR: [
          { lastSourceModifiedAt: null },
          { lastSourceModifiedAt: { lt: source.sourceModifiedAt } },
        ],
      },
      data: {
        lastKvStatus: source.sourceStatus,
        lastSyncedAt: new Date(),
        lastSourceModifiedAt: source.sourceModifiedAt,
      },
    });
    if (watermark.count !== 1)
      throw new ConflictException("KiotViet order link changed.");

    return "UPDATED";
  }

  private async recordTransition(
    tx: Prisma.TransactionClient,
    order: LifecycleOrder,
    source: KiotVietSourceInspection,
    details?: Readonly<VerifiedKiotVietStatusDetails>,
  ): Promise<void> {
    const status = source.mappedOrderStatus;
    if (details && statusByDetailKind[details.kind] !== status) {
      throw new ConflictException(
        "The verified details do not match the source status.",
      );
    }

    if (details?.kind === "RETURN_RECEIVED") {
      if (order.status === status) return;
      const result = await this.deliveryReturn.finalize(tx, {
        orderId: order.id,
        expectedVersion: order.version,
        receiptId: details.receiptId,
        sourceDocumentId: details.sourceDocumentId,
        sourceVerified: true,
        deliveryTerminated: true,
        receiptVerified: true,
      });
      await this.outbox.record(tx, result.transition);
      return;
    }

    if (details?.kind === "FAILED" || details?.kind === "RETURNING") {
      await this.persistence.recordDeliveryFailure(
        tx,
        order.id,
        order.version,
        {
          source: "KIOTVIET",
          verified: true,
          kind: details.kind,
          occurredAt: source.sourceModifiedAt,
        },
      );
      return;
    }

    if (order.status === status) return;
    const change =
      status === "CANCELLED"
        ? await this.persistence.cancel(tx, order.id, order.version, {
            source: "KIOTVIET",
            verified: true,
            reason: details?.kind === "CANCELLED" ? details.reason : "",
          })
        : await this.persistence.applyKiotVietProgress(
            tx,
            order,
            status,
            source.sourceModifiedAt,
          );
    await this.history.record(tx, change);
    await this.outbox.record(tx, change);
  }
}
