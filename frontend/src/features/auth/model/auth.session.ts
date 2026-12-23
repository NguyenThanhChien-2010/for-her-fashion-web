const ACCESS_TOKEN_KEY = "forher.accessToken";
const REFRESH_TOKEN_KEY = "forher.refreshToken";
const ACCOUNT_KEY = "forher.account";

export interface AuthAccount {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: "CUSTOMER" | "STAFF" | "ADMIN";
  status: "PENDING_VERIFICATION" | "ACTIVE" | "LOCKED";
}

interface StoredAuthSession {
  accessToken: string;
  refreshToken: string;
  account: AuthAccount;
}

function storageFor(rememberMe: boolean): Storage {
  return rememberMe ? window.localStorage : window.sessionStorage;
}

export function saveAuthSession(session: StoredAuthSession, rememberMe: boolean): void {
  clearAuthSession();
  const storage = storageFor(rememberMe);
  storage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  storage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  storage.setItem(ACCOUNT_KEY, JSON.stringify(session.account));
  window.dispatchEvent?.(new Event("forher-session"));
}

export function subscribeAuthSession(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("forher-session", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("forher-session", update);
  };
}

export function getAccessToken(): string | null {
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY)
    ?? window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return window.sessionStorage.getItem(REFRESH_TOKEN_KEY)
    ?? window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function replaceAuthTokens(
  session: StoredAuthSession,
  expectedRefreshToken: string,
): boolean {
  if (getRefreshToken() !== expectedRefreshToken) return false;
  const storage = window.sessionStorage.getItem(REFRESH_TOKEN_KEY)
    ? window.sessionStorage : window.localStorage;
  storage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  storage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  storage.setItem(ACCOUNT_KEY, JSON.stringify(session.account));
  window.dispatchEvent?.(new Event("forher-session"));
  return true;
}

export function getAuthAccount(): AuthAccount | null {
  const raw = window.sessionStorage.getItem(ACCOUNT_KEY)
    ?? window.localStorage.getItem(ACCOUNT_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as AuthAccount;
  } catch {
    clearAuthSession();
    return null;
  }
}

export function clearAuthSession(): void {
  for (const storage of [window.sessionStorage, window.localStorage]) {
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(REFRESH_TOKEN_KEY);
    storage.removeItem(ACCOUNT_KEY);
  }
  window.dispatchEvent?.(new Event("forher-session"));
}
