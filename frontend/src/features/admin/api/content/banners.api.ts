import { isAxiosError } from "axios";
import { httpClient } from "@/shared/api/httpClient";

export const BANNER_POSITIONS = [
  "HOME_HERO",
  "HOME_AO_DAI",
  "HOME_COLLECTION",
  "ABOUT",
] as const;

export type BannerPosition = (typeof BANNER_POSITIONS)[number];

export interface AdminBanner {
  id: string;
  fileId: string;
  imageUrl: string;
  buttonText: string | null;
  linkUrl: string | null;
  position: BannerPosition;
  sortOrder: number;
  isActive: boolean;
  cropX: number;
  cropY: number;
  cropZoom: number;
  createdAt: string;
  updatedAt: string;
}

export interface BannerInput {
  fileId?: string;
  buttonText: string | null;
  linkUrl: string | null;
  position: BannerPosition;
  sortOrder: number;
  isActive: boolean;
  cropX: number;
  cropY: number;
  cropZoom: number;
}

interface ApiEnvelope<T> {
  data: T;
}

interface AdminBannerPage {
  items: AdminBanner[];
  pagination: { page: number; limit: number; total: number };
}

interface UploadedBannerFile {
  id: string;
  url: string;
}

export const BANNER_POSITION_LABELS: Record<BannerPosition, string> = {
  HOME_HERO: "Banner chính đầu trang",
  HOME_AO_DAI: "Dấu ấn áo dài",
  HOME_COLLECTION: "Collection",
  ABOUT: "Giới thiệu",
};

export async function fetchAdminBanners(): Promise<AdminBanner[]> {
  const banners: AdminBanner[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<ApiEnvelope<AdminBannerPage>>(
      "/admin/banners",
      { params: { page, limit: 100 } },
    );
    const { items, pagination } = response.data.data;
    banners.push(...items);
    if (!items.length || banners.length >= pagination.total) return banners;
  }
}

export async function uploadBannerImage(
  file: File,
): Promise<UploadedBannerFile> {
  const formData = new FormData();
  formData.append("purpose", "BANNER");
  formData.append("file", file);

  const response = await httpClient.post<ApiEnvelope<UploadedBannerFile>>(
    "/uploads",
    formData,
  );
  return response.data.data;
}

export async function createBanner(input: BannerInput): Promise<AdminBanner> {
  if (!input.fileId) throw new Error("Vui lòng chọn ảnh banner.");

  const response = await httpClient.post<ApiEnvelope<AdminBanner>>(
    "/admin/banners",
    input,
    { headers: { "Idempotency-Key": crypto.randomUUID() } },
  );
  return response.data.data;
}

export async function updateBanner(
  bannerId: string,
  input: Partial<BannerInput>,
): Promise<AdminBanner> {
  const response = await httpClient.patch<ApiEnvelope<AdminBanner>>(
    `/admin/banners/${bannerId}`,
    input,
  );
  return response.data.data;
}

export async function deleteBanner(bannerId: string): Promise<void> {
  await httpClient.delete(`/admin/banners/${bannerId}`);
}

export function getBannerErrorMessage(error: unknown): string {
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
