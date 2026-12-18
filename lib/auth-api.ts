export interface AuthProfile {
  user?: Record<string, unknown>;
  role?: Record<string, unknown> | string;
  roleKey?: string;
  permissions?: string[];
  persona?: Record<string, unknown>;
  isImpersonating?: boolean;
  [key: string]: unknown;
}

export const isAuthApiConfigured = process.env.NEXT_PUBLIC_AUTH_ENABLED === "true";

async function authRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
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
    const message = typeof outer.message === "string" ? outer.message : `Authentication request failed (${response.status}).`;
    throw new Error(message);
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