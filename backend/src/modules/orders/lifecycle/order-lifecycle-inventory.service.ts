import { Injectable } from "@nestjs/common";
import { InventoryReason, type Prisma } from "@prisma/client";
import {
  OrderInventoryService,
  type OrderStockResult,
} from "../../inventory/orders/order-inventory.service";
import type { LifecyclePersistenceResult } from "./order-lifecycle-persistence.service";
import {
  evaluateLifecycleEffects,
  type InventorySourceDisposition,
  type LifecycleEffectsDecision,
} from "./order-lifecycle-effects.policy";

export interface LifecycleInventoryResult {
  readonly decision: LifecycleEffectsDecision["inventory"];
  readonly movements: readonly OrderStockResult[];
}

/** Internal adapter. Caller must verify source/payment evidence and own the
 * ReadCommitted transaction. No external calls or independent commit here.
 * Do not activate until the trusted integration boundary is available.
 */
@Injectable()
export class OrderLifecycleInventoryService {
  constructor(private readonly inventory: OrderInventoryService) {}

  async apply(
    tx: Prisma.TransactionClient,
    transition: Readonly<LifecyclePersistenceResult>,
    disposition: InventorySourceDisposition,
  ): Promise<LifecycleInventoryResult> {
    const { inventory: decision } = evaluateLifecycleEffects(
      transition,
      disposition,
    );
    if (decision !== "LOCAL_RELEASE_ELIGIBLE") {
      return { decision, movements: [] };
    }
    const movements = await this.inventory.releaseForOrder(
      tx,
      transition.orderId,
      InventoryReason.PAYMENT_EXPIRED,
      "VERIFIED_LOCAL_ONLY",
    );
    return { decision, movements };
  }
}
