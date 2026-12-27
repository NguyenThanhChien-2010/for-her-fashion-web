import type { BANNER_POSITIONS } from "../../api/content/banners.api";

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
  linkUrl?: string | null;
  position: BannerPosition;
  sortOrder: number;
  isActive: boolean;
  cropX: number;
  cropY: number;
  cropZoom: number;
}

export interface AdminBannerPage {
  items: AdminBanner[];
  pagination: { page: number; limit: number; total: number };
}

export interface UploadedBannerFile {
  id: string;
  url: string;
}
