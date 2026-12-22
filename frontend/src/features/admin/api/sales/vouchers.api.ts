import { isAxiosError } from "axios";
import { httpClient } from "@/shared/api/httpClient";
import type { Pagination } from "./orders.api";

export const voucherStatuses = {
  ACTIVE: "Đang áp dụng",
  UPCOMING: "Sắp áp dụng",
  EXPIRED: "Đã hết hạn",
  INACTIVE: "Đã ẩn",
};
export interface VoucherInput {
  code: string;
  percent: number;
  maxDiscountAmount: number;
  minSubtotal: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}
export interface Voucher extends VoucherInput {
  id: string;
  version: number;
  status: keyof typeof voucherStatuses;
}
const base = "/admin/vouchers";
export async function listVouchers(
  params: Record<string, string | number>,
  signal: AbortSignal,
) {
  const res = await httpClient.get<{
    data: { items: Voucher[]; pagination: Pagination };
  }>(base, { params, signal });
  return res.data.data;
}
export async function getVoucher(id: string, signal: AbortSignal) {
  const res = await httpClient.get<{ data: Voucher }>(base + "/" + id, {
    signal,
  });
  return res.data.data;
}
export async function createVoucher(input: VoucherInput, key: string) {
  await httpClient.post(base, input, { headers: { "Idempotency-Key": key } });
}
export async function updateVoucher(
  item: Voucher,
  changes: Partial<VoucherInput>,
) {
  await httpClient.patch(base + "/" + item.id, {
    ...changes,
    version: item.version,
  });
}
export async function deleteVoucher(item: Voucher) {
  await httpClient.delete(base + "/" + item.id, {
    headers: { "If-Match": '"' + item.version + '"' },
  });
}
export function voucherError(error: unknown) {
  if (isAxiosError(error)) {
    const response = error.response;
    if (!response)
      return "Không thể kết nối máy chủ. Hãy kiểm tra kết nối và thử lại.";
    const detail = response.data?.error;
    if (detail?.code === "VERSION_CONFLICT")
      return "Mã đã được thay đổi. Hãy đóng cửa sổ và mở lại để xem dữ liệu mới.";
    if (response.status === 403)
      return "Bạn không có quyền thực hiện thao tác này.";
    if (response.status === 404) return "Mã ưu đãi không còn tồn tại.";
    if (response.status < 500 && typeof detail?.message === "string")
      return detail.message;
  }
  return "Không thể xử lý yêu cầu. Vui lòng thử lại.";
}
