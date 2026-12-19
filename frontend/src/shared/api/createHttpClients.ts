import axios, { type InternalAxiosRequestConfig } from "axios";
import type { AuthAccount } from "@/features/auth/model/auth.session";

export function createHttpClients(baseURL: string, session: typeof import("@/features/auth/model/auth.session")) {
  const { clearAuthSession, getAccessToken, getRefreshToken, replaceAuthTokens } = session;
  const httpClient = axios.create({ baseURL, headers: { Accept: "application/json" }, timeout: 15_000 });
  const refreshClient = axios.create({ baseURL, timeout: 15_000 });
  let refreshPromise: Promise<string> | null = null;

  httpClient.interceptors.request.use(config => {
    const accessToken = getAccessToken();
    if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
    return config;
  });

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
    if (!axios.isAxiosError(error)) throw error;
    const config = error.config as (InternalAxiosRequestConfig & { authRetried?: boolean }) | undefined;
    if (!config || error.response?.status !== 401 || config.authRetried ||
        /(?:^|\/)auth\//.test(config.url ?? "")) throw error;
    const authorization = config.headers.Authorization;
    if (typeof authorization !== "string" || !authorization.startsWith("Bearer ") ||
        !getRefreshToken()) throw error;
    config.authRetried = true;
    const failedToken = authorization.slice(7);
    refreshPromise ??= refreshAccessToken(failedToken).finally(() => { refreshPromise = null; });
    const accessToken = await refreshPromise;
    config.headers.Authorization = `Bearer ${accessToken}`;
    return httpClient.request(config);
  });

  return { httpClient, refreshClient };
}
