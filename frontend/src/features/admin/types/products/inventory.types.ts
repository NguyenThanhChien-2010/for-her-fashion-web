export type InventorySyncStatus = "PENDING" | "CONFIRMED" | "NEEDS_RECONCILIATION";
export interface InventoryItem {
  variantId: string;
  sku: string;
  productName: string;
  colorName: string;
  sizeCode: string;
  availableQuantity: number;
  sourceQuantity: number | null;
  pendingEffectCount: number;
  pendingDelta: number;
  syncStatus: InventorySyncStatus;
  lastConfirmedAt: string | null;
  version: number;
}
export interface InventoryQuery {
  categoryId?: string;
  q?: string;
  productId?: string;
  stockStatus?: "IN_STOCK" | "OUT_OF_STOCK";
  syncStatus?: InventorySyncStatus;
  lastConfirmedFrom?: string;
  lastConfirmedTo?: string;
  page: number;
  limit: number;
}
export interface InventoryMovement {
  id: string;
  variantId: string;
  delta: number;
  reason: string;
  sourceReference: string | null;
  occurredAt: string;
}
export interface Page<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number };
}

export interface ProductInventoryItem {
  productId: string;
  productName: string;
  baseCode: string;
  additionalSkus: string[];
  imageUrl: string | null;
  availableQuantity: number;
  pendingEffectCount: number;
  syncStatus: InventorySyncStatus;
  lastConfirmedAt: string | null;
}
