import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma, SyncState } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { PendingInventoryEffectService } from "../../inventory/reconciliation/pending-inventory-effect.service";
import { KiotVietCatalogService } from "../catalog/kiotviet-catalog.service";
import { KiotVietApiError } from "../client/kiotviet-api.error";
import type { KiotVietProduct } from "../kiotviet.types";
import { branchStock, matchesOptions, matchInventoryProduct } from "./kiotviet-inventory-match";

const selection = {
  id: true, sku: true, manualSku: true, sizeCode: true, kiotvietVariantId: true,
  color: { select: { name: true } },
  product: { select: { name: true, baseCode: true } },
  inventory: { select: { version: true } },
} satisfies Prisma.ProductVariantSelect;
type Variant = Prisma.ProductVariantGetPayload<{ select: typeof selection }>;

@Injectable()
export class KiotVietInventorySyncService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(KiotVietInventorySyncService.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private cursor = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: KiotVietCatalogService,
    private readonly config: ConfigService,
    private readonly effects: PendingInventoryEffectService,
  ) {}

  onApplicationBootstrap() {
    if (!this.config.get<boolean>("KIOT_ENABLED", false)) return;
    const interval = this.config.get<number>("KIOT_INVENTORY_INTERVAL_MS", 60000);
    this.timer = setInterval(() => void this.syncBatch(), interval);
    this.timer.unref();
    void this.syncBatch();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  async syncBatch() {
    if (this.running) return;
    this.running = true;
    try {
      const branchId = this.config.get<number>("KIOT_BRANCH_ID");
      if (!branchId || !Number.isSafeInteger(branchId) || branchId < 1) {
        throw new Error("Invalid KIOT_BRANCH_ID");
      }
      const limit = this.config.get<number>("KIOT_SYNC_BATCH_SIZE", 20);
      const rows = await this.prisma.productVariant.findMany({
        where: { id: { gt: this.cursor } },
        select: selection, orderBy: { id: "asc" }, take: limit + 1,
      });
      const families = new Map<string, KiotVietProduct[]>();
      for (const variant of rows.slice(0, limit)) {
        this.cursor = variant.id;
        try {
          const observedAt = new Date();
          const product = await this.resolveProduct(variant, families);
          const stock = product && Number.isSafeInteger(product.id) && product.id > 0 &&
            product.code?.trim() && product.code.length <= 80 && matchesOptions(variant, product)
            ? branchStock(product, branchId) : null;
          if (product && stock) {
            await this.apply(variant, product, branchId, stock, observedAt);
          } else if (variant.kiotvietVariantId && variant.inventory) {
            // Keep the last snapshot for audit, but never sell a mismatched variant.
            await this.prisma.inventory.updateMany({
              where: { variantId: variant.id, version: variant.inventory.version, syncStatus: "CONFIRMED",
                variant: { kiotvietVariantId: variant.kiotvietVariantId } },
              data: { syncStatus: "PENDING", version: { increment: 1 } },
            });
          }
        } catch (error) {
          if (error instanceof KiotVietApiError && (error.retryable || error.status === 403)) throw error;
          this.logger.warn(`Cannot sync inventory for variant ${variant.id}: ${error instanceof Error ? error.message : "unknown error"}`);
        }
      }
      if (rows.length <= limit) this.cursor = 0;
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : "Inventory sync failed");
    } finally {
      this.running = false;
    }
  }

  private async resolveProduct(variant: Variant, families: Map<string, KiotVietProduct[]>) {
    const { sku, kiotvietVariantId, product } = variant;
    const exact = await this.catalog.getInventoryProduct(sku, kiotvietVariantId);
    // An established link must never silently move to another product.
    if (kiotvietVariantId) return String(exact?.id) === kiotvietVariantId ? exact : null;
    if (exact) return exact.code.trim().toUpperCase() === sku.trim().toUpperCase() ? exact : null;
    // An explicit SKU must never fall back to another code in the same family.
    if (variant.manualSku) return null;
    if (!families.has(product.name)) {
      const page = await this.catalog.listProducts({ name: product.name, pageSize: 100 });
      // A partial result cannot prove the match is unique.
      families.set(product.name, page.total === page.data.length ? page.data : []);
    }
    return matchInventoryProduct(variant, families.get(product.name)!);
  }

  private async apply(
    variant: Variant, product: KiotVietProduct, branchId: number,
    stock: { sourceQuantity: number; quantity: number }, observedAt: Date,
  ) {
    const variantId = variant.id;
    const sourceId = String(product.id);
    const sku = product.code.trim();
    // No network calls under locks. Recheck identity and version after the GET.
    await this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM product_variants WHERE id = ${variantId} FOR UPDATE`;
      await tx.$queryRaw`SELECT variantId FROM inventories WHERE variantId = ${variantId} FOR UPDATE`;
      const live = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: {
          ...selection, inventory: true,
          pendingEffects: {
            where: { OR: [{ releasedAt: null }, { status: { not: "CONFIRMED" } }] },
            include: { order: { select: {
              status: true, deliveryStatus: true, kiotvietLink: true,
              items: { where: { variantId }, select: { sku: true, quantity: true } },
            } } },
          },
          adjustments: { where: { status: { not: "CONFIRMED" } }, take: 1 },
        },
      });
      if (!live || live.kiotvietVariantId !== variant.kiotvietVariantId || live.sku !== variant.sku ||
          live.manualSku !== variant.manualSku ||
          live.sizeCode !== variant.sizeCode || live.color.name !== variant.color.name ||
          live.product.baseCode !== variant.product.baseCode || live.product.name !== variant.product.name) return;
      const previous = live.inventory;
      if (previous?.version !== variant.inventory?.version || previous?.syncStatus === SyncState.NEEDS_RECONCILIATION ||
          (previous?.lastConfirmedAt && previous.lastConfirmedAt >= observedAt)) return;
      if (live.adjustments.length) return;
      // Only a verified cancellation followed by a fresh branch snapshot can
      // settle an order deduction. Never clear unrelated holds from a stock count.
      const cancellations = [];
      for (const effect of live.pendingEffects) {
        const order = effect.order;
        const link = order?.kiotvietLink;
        if (!previous || live.kiotvietVariantId !== sourceId || live.sku !== sku ||
            !previous.sourceVersion?.startsWith(`kiot:${branchId}:${sourceId}:`) ||
            effect.status !== "PENDING" || effect.releasedAt || !effect.orderId || effect.delta >= 0 ||
            effect.operationKey !== `M03-ORDER-${effect.orderId}-SKU-${variantId}-DEDUCT` ||
            order?.status !== "CANCELLED" || order.deliveryStatus !== "NOT_SHIPPED" ||
            !link?.kiotvietOrderId || link.lastKvStatus !== "Đã hủy" || !link.lastSourceModifiedAt ||
            !link.lastSyncedAt || link.lastSyncedAt >= observedAt ||
            order.items.some(item => item.sku !== sku) ||
            order.items.reduce((sum, item) => sum + item.quantity, 0) !== -effect.delta) return;
        cancellations.push({ effect, orderId: effect.orderId, document: link.kiotvietOrderId,
          acknowledgedAt: link.lastSourceModifiedAt });
      }
      for (const { effect, document, acknowledgedAt } of cancellations) {
        await this.effects.releaseConfirmed(tx, {
          variantId, operationKey: effect.operationKey, expectedVersion: effect.version,
          sourceDocumentId: document, acknowledgedAt,
        });
      }
      if (!live.kiotvietVariantId || live.sku !== sku) {
        await tx.productVariant.update({
          where: { id: variantId },
          data: { kiotvietVariantId: sourceId, sku, version: { increment: 1 } },
        });
        await tx.auditLog.create({ data: {
          action: "KIOTVIET_VARIANT_LINK", entityType: "ProductVariant", entityId: String(variantId),
          before: { sku: live.sku, kiotvietVariantId: live.kiotvietVariantId },
          after: { sku, kiotvietVariantId: sourceId },
        } });
      }
      const sourceVersion = `kiot:${branchId}:${sourceId}:${observedAt.getTime()}`;
      if (!cancellations.length && previous?.syncStatus === SyncState.CONFIRMED && previous.quantity === stock.quantity &&
          previous.sourceQuantity === stock.sourceQuantity && previous.sourceVersion?.startsWith(`kiot:${branchId}:${sourceId}:`)) {
        await tx.inventory.update({ where: { variantId }, data: { lastConfirmedAt: observedAt } });
        return;
      }
      const data = { ...stock, sourceVersion, lastConfirmedAt: observedAt, syncStatus: SyncState.CONFIRMED };
      const saved = await tx.inventory.upsert({
        where: { variantId }, create: { variantId, ...data },
        update: { ...data, version: { increment: 1 } },
      });
      const delta = stock.quantity - (previous?.quantity ?? 0);
      // Record the actual change only. The source quantity already includes released stock.
      if (cancellations.length && delta === cancellations.reduce((sum, c) => sum - c.effect.delta, 0)) {
        for (const { effect, orderId, document } of cancellations) {
          await tx.inventoryMovement.create({ data: {
            variantId, delta: -effect.delta, inventoryVersion: saved.version, reason: "ORDER_CANCELLED",
            refType: "ORDER", refId: orderId, sourceDocumentId: document,
            operationKey: `M03-ORDER-${orderId}-SKU-${variantId}-RELEASE`,
          } });
        }
      } else if (delta !== 0) await tx.inventoryMovement.create({
        data: {
          variantId, delta, inventoryVersion: saved.version, reason: "KIOTVIET_SYNC",
          refType: "KIOTVIET_PRODUCT", sourceDocumentId: sourceId,
          operationKey: `kiot:inventory:${variantId}:${saved.version}`,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }
}
