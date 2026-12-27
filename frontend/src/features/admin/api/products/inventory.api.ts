import { httpClient } from "@/shared/api/httpClient";
import type { InventoryItem, InventoryQuery, InventoryMovement, Page, ProductInventoryItem } from "../../types/products/inventory.types";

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
export async function fetchProductInventory(query: InventoryQuery): Promise<Page<ProductInventoryItem>> {
  const response = await httpClient.get<{ data: Page<ProductInventoryItem> }>("/admin/inventory/products", { params: query });
  return response.data.data;
}
