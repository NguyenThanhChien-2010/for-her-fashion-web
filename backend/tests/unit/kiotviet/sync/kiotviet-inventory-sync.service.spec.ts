import { ConfigService } from "@nestjs/config";
import type { PendingInventoryEffectService } from "../../../../src/modules/inventory/reconciliation/pending-inventory-effect.service";
import type { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import type { KiotVietCatalogService } from "../../../../src/modules/kiotviet/catalog/kiotviet-catalog.service";
import { branchStock, matchInventoryProduct, matchesOptions } from "../../../../src/modules/kiotviet/sync/kiotviet-inventory-match";
import { KiotVietInventorySyncService } from "../../../../src/modules/kiotviet/sync/kiotviet-inventory-sync.service";

const variant = {
  id: 11, sku: "VA05352DENK000", sizeCode: "FREESIZE", color: { name: "Đen" },
  product: { baseCode: "VA05352", name: "Chân váy" },
  kiotvietVariantId: null, inventory: { version: 3, quantity: 5, syncStatus: "PENDING" },
};
const white = {
  id: 51, code: "VA05352", name: "Chân váy",
  attributes: [{ attributeName: "COLOR", attributeValue: "trắng" }],
  inventories: [{ branchId: 1, onHand: 99 }, { branchId: 2, onHand: 3, reserved: 1 }],
};
const black = {
  ...white, id: 52, masterProductId: 51, code: "VA05353",
  attributes: [{ attributeName: "COLOR", attributeValue: "đen" }],
  inventories: [{ branchId: 2, onHand: 0, reserved: 0 }],
};

describe("KiotViet inbound stock", () => {
  const catalog = { listProducts: jest.fn(), getInventoryProduct: jest.fn() };
  const tx = {
    $queryRaw: jest.fn(),
    productVariant: { findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    inventory: { updateMany: jest.fn(), update: jest.fn(), upsert: jest.fn() },
    auditLog: { create: jest.fn() },
    inventoryMovement: { create: jest.fn() },
  };
  const db = { ...tx, $transaction: jest.fn() };
  const releaseConfirmed = jest.fn();
  const service = new KiotVietInventorySyncService(
    db as unknown as PrismaService, catalog as unknown as KiotVietCatalogService,
    new ConfigService({ KIOT_BRANCH_ID: 2 }),
    { releaseConfirmed } as unknown as PendingInventoryEffectService,
  );
  const current = { ...variant, pendingEffects: [], adjustments: [] };
  beforeEach(() => {
    jest.resetAllMocks();
    db.$transaction.mockImplementation((fn: (client: typeof tx) => unknown) => fn(tx));
    tx.productVariant.findMany.mockResolvedValue([variant]);
    tx.productVariant.findUnique.mockResolvedValue(current);
    tx.inventory.upsert.mockResolvedValue({ version: 4 });
    catalog.getInventoryProduct.mockResolvedValue(null);
    catalog.listProducts.mockResolvedValue({ total: 2, data: [white, black] });
  });

  it("uses the sibling's actual SKU and records confirmed zero from the selected branch", async () => {
    await service.syncBatch();
    expect(tx.productVariant.update).toHaveBeenCalledWith({
      where: { id: 11 }, data: { sku: "VA05353", kiotvietVariantId: "52", version: { increment: 1 } },
    });
    expect(tx.inventory.upsert.mock.calls[0][0].update).toMatchObject({
      quantity: 0, sourceQuantity: 0, syncStatus: "CONFIRMED",
    });
    expect(tx.inventoryMovement.create.mock.calls[0][0].data).toMatchObject({
      variantId: 11, delta: -5, inventoryVersion: 4, reason: "KIOTVIET_SYNC",
    });
  });

  it("separates on-hand and sellable stock without summing other branches", () => {
    expect(branchStock(white, 2)).toEqual({ sourceQuantity: 3, quantity: 2 });
    expect(branchStock(white, 3)).toBeNull();
    expect(branchStock({ ...white, inventories: [{ branchId: 2, onHand: null }] }, 2)).toBeNull();
    expect(branchStock({ ...white, inventories: [...white.inventories, ...white.inventories] }, 2)).toBeNull();
  });

  it("requires the exact size and normalizes Vietnamese accents without guessing colors", () => {
    const dress = { ...white, name: "Áo dài xám", attributes: [{ attributeName: "SIZE", attributeValue: "M" }] };
    const medium = { sizeCode: "M", color: { name: "Xám".normalize("NFD") } };
    expect(matchesOptions(medium, dress)).toBe(true);
    expect(matchesOptions({ ...medium, sizeCode: "L" }, dress)).toBe(false);
    expect(matchesOptions({ ...medium, color: { name: "Kem" } }, dress)).toBe(false);
    expect(matchesOptions(variant, white)).toBe(false);
  });

  it("does not guess between ambiguous or partial candidate sets", async () => {
    expect(matchInventoryProduct(variant, [white, black, { ...black, id: 53 }])).toBeNull();
    catalog.listProducts.mockResolvedValue({ total: 3, data: [white, black] });
    await service.syncBatch();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("never relinks a mismatched KiotViet ID to a different option", async () => {
    tx.productVariant.findMany.mockResolvedValue([{ ...variant, kiotvietVariantId: "51" }]);
    catalog.getInventoryProduct.mockResolvedValue(white);
    await service.syncBatch();
    expect(catalog.listProducts).not.toHaveBeenCalled();
    expect(tx.inventory.upsert).not.toHaveBeenCalled();
    expect(tx.inventory.updateMany.mock.calls[0][0].data.syncStatus).toBe("PENDING");
  });

  it("keeps an unknown manual SKU pending instead of substituting a sibling", async () => {
    tx.productVariant.findMany.mockResolvedValue([{ ...variant, manualSku: true }]);
    await service.syncBatch();
    expect(catalog.getInventoryProduct).toHaveBeenCalledWith(variant.sku, null);
    expect(catalog.listProducts).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    { pendingEffects: [{ delta: -1 }] }, { adjustments: [{ status: "PENDING" }] },
    { inventory: { version: 4 } }, { inventory: { version: 3, syncStatus: "NEEDS_RECONCILIATION" } },
  ])("skips stale snapshots and unresolved operations %j", async changes => {
    tx.productVariant.findUnique.mockResolvedValue({ ...current, ...changes });
    await service.syncBatch();
    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(tx.inventory.upsert).not.toHaveBeenCalled();
  });

  it.each([["Đã hủy", 3, true], ["Đã hủy", 2, true], ["Phiếu tạm", 3, false]] as const)(
    "checks the cancellation and applies absolute stock (%s, %i)", async (lastKvStatus, onHand, verified) => {
      const linked = { ...current, sku: black.code, kiotvietVariantId: "52",
        inventory: { version: 3, syncStatus: "PENDING", quantity: 2, sourceVersion: "kiot:2:52:1" },
        pendingEffects: [{ orderId: 7, operationKey: "M03-ORDER-7-SKU-11-DEDUCT", version: 1, delta: -1,
          status: "PENDING", order: { status: "CANCELLED", deliveryStatus: "NOT_SHIPPED",
            items: [{ sku: black.code, quantity: 1 }],
            kiotvietLink: { lastKvStatus, kiotvietOrderId: "72", lastSyncedAt: new Date(1), lastSourceModifiedAt: new Date(1) },
          } }],
      };
      tx.productVariant.findMany.mockResolvedValue([linked]);
      tx.productVariant.findUnique.mockResolvedValue(linked);
      catalog.getInventoryProduct.mockResolvedValue({ ...black, inventories: [{ branchId: 2, onHand }] });
      await service.syncBatch();
      expect(releaseConfirmed).toHaveBeenCalledTimes(verified ? 1 : 0);
      expect(tx.inventory.upsert).toHaveBeenCalledTimes(verified ? 1 : 0);
      if (verified) expect(tx.inventory.upsert.mock.calls[0][0].update.quantity).toBe(onHand);
      if (verified && onHand === 3) expect(tx.inventoryMovement.create.mock.calls[0][0].data)
        .toMatchObject({ reason: "ORDER_CANCELLED", delta: 1, refId: 7 });
      else expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
    },
  );

  it("does not duplicate ledger entries on repeated reads", async () => {
    const linked = { ...current, sku: black.code, kiotvietVariantId: "52",
      inventory: { version: 3, syncStatus: "CONFIRMED", quantity: 0, sourceQuantity: 0, sourceVersion: "kiot:2:52:1" } };
    tx.productVariant.findMany.mockResolvedValue([linked]);
    tx.productVariant.findUnique.mockResolvedValue(linked);
    catalog.getInventoryProduct.mockResolvedValue(black);
    await service.syncBatch();
    expect(tx.inventory.update).toHaveBeenCalledTimes(1);
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
    expect(tx.productVariant.update).not.toHaveBeenCalled();
  });
});
