import { isAxiosError } from "axios";

export function getAdminErrorMessage(error: unknown): string {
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
