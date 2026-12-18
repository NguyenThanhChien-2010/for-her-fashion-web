import axios, { type InternalAxiosRequestConfig } from "axios";
import { env } from "@/shared/config/env";
import {
  clearAuthSession, getAccessToken, getRefreshToken, replaceAuthTokens,
  type AuthAccount,
} from "@/features/auth/model/auth.session";

export const httpClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: {
    Accept: "application/json",
  },
  timeout: 15_000,
});

httpClient.interceptors.request.use((config) => {
  const accessToken = getAccessToken();
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// A separate client prevents the refresh request from retrying itself.
const refreshClient = axios.create({ baseURL: env.apiBaseUrl, timeout: 15_000 });
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(failedAccessToken: string): Promise<string> {
  async function rotate() {
    const currentAccessToken = getAccessToken();
    if (currentAccessToken && currentAccessToken !== failedAccessToken) return currentAccessToken;
    const refreshToken = getRefreshToken();
    if (!refreshToken) throw new Error("Phiên đăng nhập đã hết hiệu lực.");
    try {
      const response = await refreshClient.post("/auth/refresh", { refreshToken });
      const tokens = (response.data.data ?? response.data) as {
        accessToken: string; refreshToken: string; account: AuthAccount;
      };
      if (!tokens.accessToken || !tokens.refreshToken || !tokens.account) {
        throw new Error("Không thể làm mới phiên đăng nhập.");
      }
      // Logging out or signing in while refresh is pending must win.
      if (!replaceAuthTokens(tokens, refreshToken)) {
        throw new Error("Phiên đăng nhập đã thay đổi.");
      }
      return tokens.accessToken;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401 &&
          getRefreshToken() === refreshToken) clearAuthSession();
      throw error;
    }
  }
  // Refresh tokens rotate on each use. Serialize across tabs as well as requests.
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request("forher-refresh-session", rotate);
  }
  return rotate();
}

httpClient.interceptors.response.use(response => response, async (error: unknown) => {
  if (!axios.isAxiosError(error)) return Promise.reject(error);
  const config = error.config as (InternalAxiosRequestConfig & { authRetried?: boolean }) | undefined;
  if (!config || error.response?.status !== 401 || config.authRetried ||
      /(?:^|\/)auth\//.test(config.url ?? "")) return Promise.reject(error);
  const authorization = config.headers.Authorization;
  if (typeof authorization !== "string" || !authorization.startsWith("Bearer ") ||
      !getRefreshToken()) return Promise.reject(error);
  config.authRetried = true;
  const failedToken = authorization.slice(7);
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken(failedToken).finally(() => { refreshPromise = null; });
  }
  const accessToken = await refreshPromise;
  config.headers.Authorization = `Bearer ${accessToken}`;
  return httpClient.request(config);
});
