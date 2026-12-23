import { toast } from "sonner";

/**
 * Toasts for what the API says. api.ts and auth-api.ts call these, so a screen does not need its own
 * toast for a failed or successful request. Same text twice in a row collapses into one toast.
 */

/** 400-class answers the user can fix are warnings; the network and server faults are errors. */
export function severityFor(status: number, code?: string): "warning" | "error" {
  if (status === 0 || status >= 500 || code === "INTERNAL" || code === "NETWORK") return "error";
  return "warning";
}

export function notifyFailure(message: string, status: number, code?: string) {
  // The session screens handle a lost session themselves.
  if (code === "UNAUTHENTICATED" || code === "TOKEN_REUSED") return;
  const level = severityFor(status, code);
  const title = level === "error" ? "Something went wrong" : "Check this and try again";
  toast[level](title, { id: `api:${code ?? status}:${message}`, description: message });
}

export function notifySuccess(message: string) {
  toast.success(message, { id: `api-ok:${message}` });
}
