import { isAxiosError } from "axios";
import { httpClient } from "@/shared/api/httpClient";
import type {
  ForgotPasswordFormValues,
  LoginFormValues,
  RegisterFormValues,
  ResetPasswordValues,
} from "../model/auth.schemas";
import type { AuthAccount } from "../model/auth.session";

export interface ActionResult {
  status: string;
  message: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  account: AuthAccount;
}

interface ApiEnvelope<T> {
  data: T;
}

function unwrap<T>(payload: T | ApiEnvelope<T>): T {
  if (typeof payload === "object" && payload !== null && "data" in payload) {
    return payload.data;
  }

  return payload;
}

export async function login(payload: LoginFormValues): Promise<AuthResult> {
  const response = await httpClient.post<AuthResult | ApiEnvelope<AuthResult>>("/auth/login", payload);
  return unwrap(response.data);
}

export async function register(payload: RegisterFormValues): Promise<ActionResult> {
  const requestBody = {
    fullName: payload.fullName,
    email: payload.email,
    phone: payload.phone,
    dateOfBirth: payload.dateOfBirth,
    password: payload.password,
    passwordConfirmation: payload.passwordConfirmation,
  };
  const response = await httpClient.post<ActionResult | ApiEnvelope<ActionResult>>("/auth/register", requestBody);
  return unwrap(response.data);
}

export async function confirmEmail(token: string): Promise<ActionResult> {
  const response = await httpClient.post<ActionResult | ApiEnvelope<ActionResult>>(
    "/auth/email-verifications/confirm", { token },
  );
  return unwrap(response.data);
}

export async function requestPasswordReset(payload: ForgotPasswordFormValues): Promise<ActionResult> {
  const response = await httpClient.post<ActionResult | ApiEnvelope<ActionResult>>(
    "/auth/password/forgot",
    payload,
  );
  return unwrap(response.data);
}

export async function checkPasswordReset(token: string, signal: AbortSignal) {
  type Result = { valid: boolean };
  const response = await httpClient.post<Result | ApiEnvelope<Result>>(
    "/auth/password/reset/check", { token }, { signal },
  );
  return unwrap(response.data).valid;
}

export async function resetPassword(token: string, values: ResetPasswordValues) {
  const response = await httpClient.post<ActionResult | ApiEnvelope<ActionResult>>(
    "/auth/password/reset", { token, ...values },
  );
  return unwrap(response.data);
}

export function getAuthErrorMessage(error: unknown): string {
  if (!isAxiosError(error)) {
    return "Đã có lỗi xảy ra. Vui lòng thử lại.";
  }

  const payload = error.response?.data as { message?: string; error?: { message?: string } } | undefined;
  return payload?.error?.message ?? payload?.message ?? "Không thể kết nối đến máy chủ.";
}
