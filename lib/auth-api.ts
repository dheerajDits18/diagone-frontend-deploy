import type { AuthErrorCode } from "@/types/auth";

/** An error from the auth routes. `code` is the API's error code when it sent one. */
export class AuthApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: AuthErrorCode | string) {
    super(message);
    this.name = "AuthApiError";
  }
}

export interface AuthProfile {
  user?: Record<string, unknown>;
  role?: Record<string, unknown> | string;
  roleKey?: string;
  permissions?: string[];
  persona?: Record<string, unknown>;
  isImpersonating?: boolean;
  [key: string]: unknown;
}

const REFRESH_RETRY_DELAY_MS = 400;

async function authRequest<T>(path: string, method = "GET", body?: unknown, retried = false): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload: unknown = await response.json().catch(() => null);
  const outer = typeof payload === "object" && payload !== null ? payload as Record<string, unknown> : {};

  if (!response.ok || outer.success === false) {
    const error = typeof outer.error === "object" && outer.error !== null ? outer.error as Record<string, unknown> : {};
    const message = typeof outer.message === "string" ? outer.message : `Authentication request failed (${response.status}).`;
    // The API answered REFRESH_RACE: a parallel request rotated the token and its cookie is on the way.
    // Retry once with the newer cookie. This is not a sign-out.
    if (typeof error.code === "string" && error.code === "REFRESH_RACE" && !retried) {
      await new Promise((resolve) => setTimeout(resolve, REFRESH_RETRY_DELAY_MS));
      return authRequest<T>(path, method, body, true);
    }
    throw new AuthApiError(message, response.status, typeof error.code === "string" ? error.code : undefined);
  }
  return ("data" in outer ? outer.data : payload) as T;
}

export async function signInWithApi(email: string, password: string): Promise<AuthProfile> {
  return authRequest<AuthProfile>("login", "POST", { email, password });
}

export async function restoreApiSession(): Promise<AuthProfile> {
  return authRequest<AuthProfile>("me");
}

export async function refreshApiSession(): Promise<AuthProfile> {
  await authRequest<unknown>("refresh", "POST");
  return restoreApiSession();
}

export async function signOutFromApi() {
  await authRequest<unknown>("logout", "POST");
}

export async function requestPasswordReset(email: string) {
  await authRequest<unknown>("forgot-password", "POST", { email });
}

export async function resetPassword(token: string, newPassword: string) {
  await authRequest<unknown>("reset-password", "POST", { token, newPassword });
}

export async function changePassword(currentPassword: string, newPassword: string) {
  await authRequest<unknown>("change-password", "POST", { currentPassword, newPassword });
}

export async function impersonateUser(userId: string): Promise<AuthProfile> {
  await authRequest<unknown>(`impersonate/${encodeURIComponent(userId)}`, "POST");
  return restoreApiSession();
}

export async function stopImpersonating(): Promise<AuthProfile> {
  await authRequest<unknown>("stop-impersonating", "POST");
  return restoreApiSession();
}