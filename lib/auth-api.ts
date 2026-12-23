import type { AuthErrorCode } from "@/types/auth";
import { looksLikeMarkup, safeMessage } from "@/lib/http-message";
import { notifyFailure, notifySuccess } from "@/lib/notify";

/** An error from the auth routes. `code` is the API's error code when it sent one. */
export class AuthApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: AuthErrorCode | string, readonly retryAfterSeconds?: number) {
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
const QUIET_AUTH_PATHS = new Set(["me", "refresh", "logout"]);

async function authRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  return (await authRequestWithMessage<T>(path, method, body)).data;
}

/** Like authRequest, and also returns the API's message, for replies whose text depends on what happened. */
async function authRequestWithMessage<T>(path: string, method = "GET", body?: unknown, retried = false): Promise<{ data: T; message?: string }> {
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
    const message = safeMessage(typeof outer.message === "string" ? outer.message : undefined, response.status);
    // The API answered REFRESH_RACE: a parallel request rotated the token and its cookie is on the way.
    // Retry once with the newer cookie. This is not a sign-out.
    if (typeof error.code === "string" && error.code === "REFRESH_RACE" && !retried) {
      await new Promise((resolve) => setTimeout(resolve, REFRESH_RETRY_DELAY_MS));
      return authRequestWithMessage<T>(path, method, body, true);
    }
    const retryAfter = Number(response.headers.get("retry-after"));
    const failure = new AuthApiError(
      message,
      response.status,
      typeof error.code === "string" ? error.code : undefined,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    );
    // Session restore and refresh run unprompted, so they stay quiet; everything the user submits is toasted.
    if (!QUIET_AUTH_PATHS.has(path)) notifyFailure(describeAuthError(failure), response.status, failure.code);
    throw failure;
  }
  const message = typeof outer.message === "string" ? outer.message : undefined;
  // Signing in has no message of its own from the API, so say it here.
  if (path === "login") notifySuccess(message && !looksLikeMarkup(message) ? message : "Signed in successfully");
  return { data: ("data" in outer ? outer.data : payload) as T, message };
}

/** A plain message for each sign-in error code. Falls back to the API's own message. */
export function describeAuthError(reason: unknown, fallback = "Unable to complete the request."): string {
  if (!(reason instanceof AuthApiError)) return reason instanceof Error ? reason.message : fallback;
  switch (reason.code) {
    case "INVALID_CREDENTIALS":
      return reason.status === 401 ? "Email or password is incorrect." : reason.message;
    case "ACCOUNT_LOCKED":
      return "Too many failed attempts. Try again in 15 minutes, or reset your password.";
    case "RATE_LIMITED": {
      const wait = reason.retryAfterSeconds;
      return wait ? `Too many attempts. Try again in ${wait < 60 ? `${wait} seconds` : `${Math.ceil(wait / 60)} minutes`}.` : "Too many attempts. Wait a minute and try again.";
    }
    case "LINK_INVALID":
      return "This link has expired or was already used. Ask your administrator for a new one.";
    case "TOKEN_REUSED":
    case "UNAUTHENTICATED":
      return reason.status === 401 ? "Your session has ended. Sign in again." : reason.message;
    default:
      return reason.message;
  }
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

/**
 * Ends this session in the API. If it keeps losing refresh races to other requests (authRequest
 * already retried once), the last try clears this browser's cookies whatever the API answers.
 */
export async function signOutFromApi() {
  try {
    await authRequest<unknown>("logout", "POST", {});
  } catch (reason) {
    if (reason instanceof AuthApiError && reason.code === "REFRESH_RACE") {
      await authRequest<unknown>("logout", "POST", { force: true });
      return;
    }
    throw reason;
  }
}

/**
 * Returns the API's message. It says whether reset emails are set up, and is the same whether or not
 * the account exists. Show it as is: never claim an email was sent on the browser's own say-so.
 */
export async function requestPasswordReset(email: string): Promise<string | undefined> {
  return (await authRequestWithMessage<unknown>("forgot-password", "POST", { email })).message;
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