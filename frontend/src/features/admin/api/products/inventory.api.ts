import { httpClient } from "@/shared/api/httpClient";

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
interface Page<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number };
}
export async function fetchInventory(query: InventoryQuery): Promise<Page<InventoryItem>> {
  const response = await httpClient.get<{ data: Page<InventoryItem> }>("/admin/inventory", { params: query });
  return response.data.data;
}
export async function fetchInventoryMovements(variantId: string, page: number): Promise<Page<InventoryMovement>> {
  const response = await httpClient.get<{ data: Page<InventoryMovement> }>(
    `/admin/inventory/${encodeURIComponent(variantId)}/movements`, { params: { page, limit: 10 } },
  );
  return response.data.data;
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
export async function fetchProductInventory(query: InventoryQuery): Promise<Page<ProductInventoryItem>> {
  const response = await httpClient.get<{ data: Page<ProductInventoryItem> }>("/admin/inventory/products", { params: query });
  return response.data.data;
}
