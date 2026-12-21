import { useSyncExternalStore } from "react";
import { isAxiosError } from "axios";
import { getAccessToken, getAuthAccount } from "@/features/auth/model/auth.session";
import { httpClient } from "@/shared/api/httpClient";
import type { ApiEnvelope } from "@/features/home/model/home.types";

function customerId() {
  const account = getAuthAccount();
  return getAccessToken() && account?.role === "CUSTOMER" ? account.id : null;
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("forher-session", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("forher-session", update);
  };
}

export function useCustomerId() {
  return useSyncExternalStore(subscribe, customerId);
}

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
