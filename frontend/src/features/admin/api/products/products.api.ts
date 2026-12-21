import { isAxiosError } from "axios";
import { httpClient } from "@/shared/api/httpClient";

interface ApiEnvelope<T> {
  data: T;
}

interface Paginated<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number };
}

export type ProductStatus = "ACTIVE" | "HIDDEN" | "DISCONTINUED";

export interface AdminColor {
  id: string;
  name: string;
  skuSuffix: string;
  hex: string | null;
}

export interface AdminSize {
  code: string;
  label: string;
}

export interface AdminSizeChart {
  id: string;
  name: string;
}

export interface AdminProductImage {
  sku?: string;
  sizeCode?: string;
  fileId: string;
  colorId: string | null;
  sortOrder: number;
  url: string;
}

export interface AdminProductVariant {
  manualSku: boolean;
  id: string;
  version: number;
  colorId: string;
  colorName: string;
  colorHex: string | null;
  sizeCode: string;
  sizeName: string;
  sku: string;
  price: number | null;
  isActive: boolean;
  quantity: number;
  sourceQuantity: number | null;
  syncStatus: "PENDING" | "CONFIRMED" | "NEEDS_RECONCILIATION";
}

export interface AdminProduct {
  additionalSkus?: string[];
  id: string;
  version: number;
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  sizeChartId: string | null;
  price: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  description?: string;
  productDetails?: string;
  status: ProductStatus;
  images: AdminProductImage[];
  variants: AdminProductVariant[];
}

export interface AdminProductListItem {
  additionalSkus?: string[];
  id: string;
  version: number;
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  categoryName: string;
  price: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  status: ProductStatus;
  availability: "AVAILABLE" | "OUT_OF_STOCK" | "UNAVAILABLE";
  inventoryTotal: number;
  sizes: string[];
  images: AdminProductImage[];
}

export interface AdminProductListParams {
  page: number;
  limit: number;
  search?: string;
  categoryId?: string;
  status?: ProductStatus;
  stock?: "IN_STOCK" | "OUT_OF_STOCK";
}

export interface AdminProductListPage {
  items: AdminProductListItem[];
  pagination: { page: number; limit: number; total: number };
}

export interface ProductInput {
  additionalSkus?: string[];
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  sizeChartId?: string | null;
  price: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  description: string;
  productDetails: string;
  images: Array<{ fileId: string; colorId: string; sku?: string; sizeCode?: string }>;
  status: ProductStatus;
}

export interface UploadedProductFile {
  id: string;
  url: string;
}

export async function fetchAdminColors(): Promise<AdminColor[]> {
  const colors: AdminColor[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<ApiEnvelope<Paginated<AdminColor>>>(
      "/admin/colors", { params: { page, limit: 100 } },
    );
    const { items, pagination } = response.data.data;
    colors.push(...items);
    if (!items.length || colors.length >= pagination.total) return colors;
  }
}

export async function createAdminColor(input: { name: string; hex?: string; skuSuffix?: string }): Promise<AdminColor> {
  const response = await httpClient.post<ApiEnvelope<AdminColor>>("/admin/colors", input,
    { headers: { "Idempotency-Key": crypto.randomUUID() } });
  return response.data.data;
}

export async function fetchAdminSizes(): Promise<AdminSize[]> {
  const sizes: AdminSize[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<ApiEnvelope<Paginated<AdminSize>>>(
      "/admin/sizes", { params: { page, limit: 100 } },
    );
    const { items, pagination } = response.data.data;
    sizes.push(...items);
    if (!items.length || sizes.length >= pagination.total) return sizes;
  }
}

export async function createAdminSize(input: { code: string; name: string }): Promise<AdminSize> {
  const response = await httpClient.post<ApiEnvelope<AdminSize>>("/admin/sizes", input,
    { headers: { "Idempotency-Key": crypto.randomUUID() } });
  return response.data.data;
}

export async function updateAdminColor(id: string, input: { name: string; hex: string | null; skuSuffix?: string }): Promise<void> {
  await httpClient.patch(`/admin/colors/${encodeURIComponent(id)}`, input);
}
export async function updateAdminSize(code: string, input: { name: string }): Promise<void> {
  await httpClient.patch(`/admin/sizes/${encodeURIComponent(code)}`, input);
}
export async function deleteAdminOption(kind: "colors" | "sizes", id: string): Promise<void> {
  await httpClient.delete(`/admin/${kind}/${encodeURIComponent(id)}`);
}

export async function fetchAdminSizeCharts(): Promise<AdminSizeChart[]> {
  const charts: AdminSizeChart[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<ApiEnvelope<Paginated<AdminSizeChart>>>(
      "/admin/size-charts/options",
      { params: { page, limit: 100 } },
    );
    const { items, pagination } = response.data.data;
    charts.push(...items);
    if (!items.length || charts.length >= pagination.total) return charts;
  }
}

export async function fetchAdminProduct(
  productId: string,
): Promise<AdminProduct> {
  const response = await httpClient.get<ApiEnvelope<AdminProduct>>(
    `/admin/products/${productId}`,
  );
  return response.data.data;
}

export async function fetchAdminProducts(
  params: AdminProductListParams,
): Promise<AdminProductListPage> {
  const response = await httpClient.get<ApiEnvelope<AdminProductListPage>>(
    "/admin/products",
    { params },
  );
  return response.data.data;
}

export async function createAdminProduct(
  input: ProductInput,
): Promise<AdminProduct> {
  const payload = {
    ...input,
    sizeChartId: input.sizeChartId || undefined,
  };
  const response = await httpClient.post<ApiEnvelope<AdminProduct>>(
    "/admin/products",
    payload,
    { headers: { "Idempotency-Key": crypto.randomUUID() } },
  );
  return response.data.data;
}

export async function updateAdminProduct(
  productId: string,
  version: number,
  input: ProductInput,
): Promise<AdminProduct> {
  const response = await httpClient.patch<ApiEnvelope<AdminProduct>>(
    `/admin/products/${productId}`,
    { version, ...input },
  );
  return response.data.data;
}

export async function uploadProductImage(
  file: File,
): Promise<UploadedProductFile> {
  const formData = new FormData();
  formData.append("purpose", "PRODUCT");
  formData.append("file", file);
  const response = await httpClient.post<ApiEnvelope<UploadedProductFile>>(
    "/uploads",
    formData,
  );
  return response.data.data;
}

export async function createAdminVariant(
  productId: string,
  colorId: string,
  sizeCode: string,
): Promise<void> {
  await httpClient.post(
    `/admin/products/${productId}/variants`,
    { colorId, sizeCode },
    { headers: { "Idempotency-Key": crypto.randomUUID() } },
  );
}

export async function setAdminVariantActive(
  variant: AdminProductVariant,
  isActive: boolean,
): Promise<void> {
  await httpClient.patch(`/admin/variants/${variant.id}`, {
    version: variant.version,
    status: isActive ? "ACTIVE" : "INACTIVE",
  });
}

export async function deleteAdminProduct(
  productId: string,
  version: number,
): Promise<void> {
  await httpClient.delete(`/admin/products/${productId}`, {
    headers: { "If-Match": `"${version}"` },
  });
}

export function getConflictingProductId(error: unknown): string | undefined {
  if (!isAxiosError(error) || error.response?.status !== 409) return;
  const details = error.response.data?.error?.details;
  if (!Array.isArray(details)) return;
  const id = details.find(detail => detail?.field === "existingProductId")?.message;
  return typeof id === "string" && /^[1-9]\d*$/.test(id) ? id : undefined;
}

export async function setAdminProductVisibility(productId: string, version: number, visible: boolean): Promise<void> {
  await httpClient.patch(`/admin/products/${productId}`, { version, status: visible ? "ACTIVE" : "HIDDEN" });
}
