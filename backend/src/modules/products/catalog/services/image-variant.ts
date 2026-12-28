import type { Prisma } from "@prisma/client";
import { conflictError, validationError } from "../../variants/utils/variant.utils";

export interface ProductImageInput {
  fileId: number;
  colorId: number | null;
  sortOrder: number;
  sizeCode?: string;
  sku?: string;
  imageCode?: string;
}

// A code shared across sizes is image metadata only. Only size-specific SKUs affect inventory.
export async function saveImageVariants(
  tx: Prisma.TransactionClient,
  productId: number,
  images: ProductImageInput[],
  actorId: number,
) {
  const byOption = new Map<string, string>();
  const codes = new Set<string>();
  for (const { colorId, sizeCode, sku } of images) {
    if (sku === undefined && sizeCode === undefined) continue;
    if (!colorId || !sizeCode || !sku || sku.length > 80 || Array.from(sku).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
      throw validationError("Ảnh có SKU phải có màu, size và mã hợp lệ.");
    }
    const key = `${colorId}:${sizeCode}`;
    if (byOption.get(key) === sku) continue;
    if (byOption.has(key)) throw validationError(`Các ảnh cùng màu và size ${sizeCode} phải dùng chung SKU.`);
    if (codes.has(sku)) throw validationError(`SKU ${sku} chỉ được dùng cho một màu và size.`);
    codes.add(sku);
    byOption.set(key, sku);
    const option = { productId, colorId, sizeCode };
    const existing = await tx.productVariant.findUnique({
      where: { productId_colorId_sizeCode: option },
      select: { id: true, sku: true, version: true, kiotvietVariantId: true, manualSku: true,
        inventory: { select: { syncStatus: true, sourceQuantity: true } } },
    });
    if (existing?.sku.toUpperCase() === sku && (existing.manualSku || existing.kiotvietVariantId)) continue;
    if (existing && (existing.kiotvietVariantId || existing.inventory?.syncStatus !== "PENDING" ||
        existing.inventory.sourceQuantity !== null)) {
      throw conflictError(`Size ${sizeCode} đã liên kết SKU ${existing.sku}. Hãy chọn đúng mã của biến thể.`);
    }
    const size = await tx.size.findUnique({ where: { code: sizeCode }, select: { isActive: true } });
    if (!size?.isActive) throw validationError(`Size ${sizeCode} không khả dụng.`);
    const owner = await tx.productVariant.findUnique({ where: { sku }, select: { id: true } });
    if (owner && owner.id !== existing?.id) throw conflictError(`SKU ${sku} đã thuộc biến thể khác.`);
    let variantId: number;
    if (existing) {
      const result = await tx.productVariant.updateMany({
        where: { id: existing.id, version: existing.version, kiotvietVariantId: null,
          inventory: { syncStatus: "PENDING", sourceQuantity: null },
          pendingEffects: { none: {} }, adjustments: { none: {} }, orderItems: { none: {} } },
        data: { sku, manualSku: true, version: { increment: 1 } },
      });
      if (!result.count) throw conflictError("Biến thể đã thay đổi hoặc đã phát sinh giao dịch.");
      variantId = existing.id;
    } else {
      const created = await tx.productVariant.create({
        data: { ...option, sku, manualSku: true, inventory: { create: {} } },
        select: { id: true },
      });
      variantId = created.id;
    }
    await tx.auditLog.create({ data: {
      actorId, action: existing ? "PRODUCT_VARIANT_UPDATE" : "PRODUCT_VARIANT_CREATE",
      entityType: "ProductVariant", entityId: String(variantId),
      ...(existing && { before: { sku: existing.sku } }), after: { ...option, sku },
    } });
  }
}
