export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthProfile {
  user?: Record<string, unknown>;
  role?: Record<string, unknown> | string;
  roleKey?: string;
  permissions?: string[];
  persona?: Record<string, unknown>;
  [key: string]: unknown;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
const ACCESS_TOKEN_KEY = "diagone-access-token";
const REFRESH_TOKEN_KEY = "diagone-refresh-token";
const IMPERSONATION_KEY = "diagone-impersonation-original";

export const isAuthApiConfigured = Boolean(API_BASE_URL);

function readTokens(): AuthTokens | null {
  try {
    const accessToken = window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
    const refreshToken = window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
    return accessToken && refreshToken ? { accessToken, refreshToken } : null;
  } catch {
    return null;
  }
}

function saveTokens(tokens: AuthTokens) {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  window.sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export function clearAuthTokens() {
  try {
    window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    window.sessionStorage.removeItem(IMPERSONATION_KEY);
  } catch {
    /* Storage may be unavailable in private browsing contexts. */
  }
}

async function readResponse<T>(response: Response): Promise<T> {
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body === "object" && body !== null && "message" in body && typeof body.message === "string"
      ? body.message
      : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  if (typeof body === "object" && body !== null && "success" in body) {
    if (body.success === false) {
      throw new Error("message" in body && typeof body.message === "string" ? body.message : "The API rejected the request.");
    }
    if ("data" in body) return body.data as T;
  }
  return body as T;
}

function tokensFrom(value: unknown): AuthTokens | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const accessToken = record.accessToken ?? record.access_token;
  const refreshToken = record.refreshToken ?? record.refresh_token;
  return typeof accessToken === "string" && typeof refreshToken === "string"
    ? { accessToken, refreshToken }
    : null;
}

function accessTokenFrom(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const token = record.accessToken ?? record.access_token ?? record.token;
  return typeof token === "string" ? token : null;
}

export function isImpersonatingSession(): boolean {
  try {
    return window.sessionStorage.getItem(IMPERSONATION_KEY) !== null;
  } catch {
    return false;
  }
}

async function refreshSession(): Promise<string | null> {
  const current = readTokens();
  if (!API_BASE_URL || !current || isImpersonatingSession()) return null;
  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: current.refreshToken }),
  });
  const data = await readResponse<unknown>(response);
  const tokens = tokensFrom(data);
  if (!tokens) return null;
  saveTokens(tokens);
  return tokens.accessToken;
}

async function authenticatedRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  if (!API_BASE_URL) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.");
  const current = readTokens();
  if (!current) throw new Error("Your session has expired. Please sign in again.");

  const send = (accessToken: string) => fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      Authorization: `Bearer ${accessToken}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let response = await send(current.accessToken);
  if (response.status === 401) {
    let accessToken: string | null;
    try {
      accessToken = await refreshSession();
    } catch {
      clearAuthTokens();
      throw new Error("Your session has expired. Please sign in again.");
    }
    if (!accessToken) {
      if (isImpersonatingSession()) {
        throw new Error("The impersonation session expired. Stop impersonating to return to your account.");
      }
      clearAuthTokens();
      throw new Error("Your session has expired. Please sign in again.");
    }
    response = await send(accessToken);
  }
  return readResponse<T>(response);
}

export async function signInWithApi(email: string, password: string): Promise<AuthProfile> {
  if (!API_BASE_URL) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.");
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await readResponse<unknown>(response);
  const tokenData = tokensFrom(data) ?? (typeof data === "object" && data !== null && "session" in data ? tokensFrom(data.session) : null);
  if (!tokenData) throw new Error("The API response did not include access and refresh tokens.");
  saveTokens(tokenData);
  return authenticatedRequest<AuthProfile>("/auth/me");
}

export async function restoreApiSession(): Promise<AuthProfile> {
  try {
    return await authenticatedRequest<AuthProfile>("/auth/me");
  } catch (error) {
    if (!isImpersonatingSession()) throw error;
    return stopImpersonating();
  }
}

export async function signOutFromApi() {
  if (!API_BASE_URL) return;
  try {
    await authenticatedRequest<unknown>("/auth/logout", "POST");
  } finally {
    clearAuthTokens();
  }
}

async function publicAuthRequest(path: string, body: Record<string, string>) {
  if (!API_BASE_URL) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.");
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readResponse<unknown>(response);
}

export async function requestPasswordReset(email: string) {
  await publicAuthRequest("/auth/forgot-password", { email });
}

export async function resetPassword(token: string, newPassword: string) {
  await publicAuthRequest("/auth/reset-password", { token, newPassword });
}

export async function changePassword(currentPassword: string, newPassword: string) {
  await authenticatedRequest<unknown>("/auth/change-password", "POST", { currentPassword, newPassword });
}

export async function impersonateUser(userId: string): Promise<AuthProfile> {
  const original = readTokens();
  if (!original) throw new Error("Sign in again before impersonating a user.");
  const data = await authenticatedRequest<unknown>(`/auth/impersonate/${encodeURIComponent(userId)}`, "POST");
  const nextTokens = tokensFrom(data);
  const accessToken = nextTokens?.accessToken ?? accessTokenFrom(data);
  if (!accessToken) throw new Error("The impersonation response did not include an access token.");

  window.sessionStorage.setItem(IMPERSONATION_KEY, JSON.stringify(original));
  saveTokens({ accessToken, refreshToken: nextTokens?.refreshToken ?? original.refreshToken });
  try {
    return await authenticatedRequest<AuthProfile>("/auth/me");
  } catch (error) {
    restoreOriginalSession();
    throw error;
  }
}

function restoreOriginalSession() {
  try {
    const stored = window.sessionStorage.getItem(IMPERSONATION_KEY);
    if (!stored) return false;
    const original = tokensFrom(JSON.parse(stored));
    if (!original) return false;
    saveTokens(original);
    window.sessionStorage.removeItem(IMPERSONATION_KEY);
    return true;
  } catch {
    return false;
  }
}

export async function stopImpersonating(): Promise<AuthProfile> {
  if (!restoreOriginalSession()) throw new Error("The original administrator session is no longer available.");
  return authenticatedRequest<AuthProfile>("/auth/me");
}