import { isAxiosError } from "axios";
import { httpClient } from "@/shared/api/httpClient";

interface ApiEnvelope<T> {
  data: T;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  isVisible: boolean;
  version: number;
}

export interface CategoryRow extends AdminCategory {
  productCount: number;
  sortOrder: number;
}

interface AdminCategoryPage {
  items: CategoryRow[];
  pagination: { page: number; limit: number; total: number };
}

export interface CategoryInput {
  sortOrder: number;
  name: string;
  slug: string;
  parentId: string | null;
  isVisible: boolean;
}

export async function fetchAdminCategories(): Promise<CategoryRow[]> {
  const categories: CategoryRow[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<ApiEnvelope<AdminCategoryPage>>(
      "/admin/categories",
      { params: { page, limit: 100 } },
    );
    const { items, pagination } = response.data.data;
    categories.push(...items);
    if (!items.length || categories.length >= pagination.total) return categories;
  }
}

export async function createAdminCategory(
  input: CategoryInput,
): Promise<AdminCategory> {
  const response = await httpClient.post<ApiEnvelope<AdminCategory>>(
    "/admin/categories",
    input,
    { headers: { "Idempotency-Key": crypto.randomUUID() } },
  );
  return response.data.data;
}

export async function updateAdminCategory(
  categoryId: string,
  version: number,
  input: Partial<CategoryInput>,
): Promise<AdminCategory> {
  const response = await httpClient.patch<ApiEnvelope<AdminCategory>>(
    `/admin/categories/${categoryId}`,
    { version, ...input },
  );
  return response.data.data;
}

export async function deleteAdminCategory(
  categoryId: string,
  version: number,
): Promise<void> {
  await httpClient.delete(`/admin/categories/${categoryId}`, {
    headers: { "If-Match": `"${version}"` },
  });
}

export function getCategoryAdminErrorMessage(error: unknown): string {
  if (!isAxiosError(error)) {
    return error instanceof Error
      ? error.message
      : "Đã có lỗi xảy ra. Vui lòng thử lại.";
  }
  const payload = error.response?.data as
    { message?: string; error?: { message?: string } } | undefined;
  return (
    payload?.error?.message ??
    payload?.message ??
    "Không thể kết nối đến máy chủ."
  );
}
