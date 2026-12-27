import { isAxiosError } from "axios";
import { httpClient } from "@/shared/api/httpClient";
import type { ApiEnvelope } from "@/features/home/types/home.types";

export function shopError(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 401) return "Vui lòng đăng nhập lại.";
    const message = error.response?.data?.error?.message ?? error.response?.data?.message;
    if (typeof message === "string") return message;
  }
  return "Không thể thực hiện yêu cầu. Vui lòng thử lại.";
}

export async function postOnce<T>(url: string, body: unknown, key: string = crypto.randomUUID()) {
  const response = await httpClient.post<ApiEnvelope<T>>(url, body, {
    headers: { "Idempotency-Key": key },
  });
  return response.data.data;
}
