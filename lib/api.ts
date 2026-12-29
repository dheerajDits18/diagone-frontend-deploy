/**
 * Client for the data routes in app/api/data. The browser never holds a token and never calls the
 * API directly; the server route adds the token. Responses are { success, data, message?, meta? }.
 */

import { safeMessage } from "@/lib/http-message";
import { notifyFailure, notifySuccess } from "@/lib/notify";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface Paged<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

type Query = Record<string, string | number | undefined | null>;

const RACE_RETRY_DELAY_MS = 400;

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function withQuery(path: string, query?: Query): string {
  if (!query) return `/api/data/${path}`;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== null && value !== "")
      params.set(key, String(value));
  const text = params.toString();
  return `/api/data/${path}${text ? `?${text}` : ""}`;
}

async function request(
  method: string,
  path: string,
  body?: unknown,
  query?: Query,
  retried = false,
): Promise<{ data: unknown; meta?: Record<string, unknown> }> {
  let response: Response;
  try {
    response = await fetch(withQuery(path, query), {
      method,
      cache: "no-store",
      credentials: "same-origin",
      // A FormData body (an upload) gets its multipart header from the browser.
      headers:
        body === undefined || body instanceof FormData
          ? undefined
          : { "Content-Type": "application/json" },
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });
  } catch {
    const offline =
      "Could not reach the server. Check your connection and try again.";
    if (method !== "GET") notifyFailure(offline, 0, "NETWORK");
    throw new ApiError(offline, 0, "NETWORK");
  }
  // A file made from what was sent, such as the report preview.
  if (
    response.ok &&
    response.headers.get("content-type")?.startsWith("application/pdf")
  )
    return { data: await response.blob() };
  const payload = asRecord(await response.json().catch(() => null));
  if (!response.ok || payload.success === false) {
    const error = asRecord(payload.error);
    const code = typeof error.code === "string" ? error.code : undefined;
    // A parallel request rotated the token a moment ago. The newer cookie is on its way: retry once.
    if (code === "REFRESH_RACE" && !retried) {
      await new Promise((resolve) => setTimeout(resolve, RACE_RETRY_DELAY_MS));
      return request(method, path, body, query, true);
    }
    const message = safeMessage(
      typeof payload.message === "string"
        ? payload.message
        : typeof error.message === "string"
          ? error.message
          : undefined,
      response.status,
    );
    // Reads show their own error state; only a change the user asked for gets a toast.
    const failure = new ApiError(
      message,
      response.status,
      code,
      asRecord(error.details),
    );
    // Closing a day with visits is a question to answer in the dialog, not a failure.
    // Why there is no AI draft stays on the page, beside the button.
    if (
      method !== "GET" &&
      code !== "CLOSED_DAY_HAS_VISITS" &&
      !code?.startsWith("DRAFT_")
    )
      notifyFailure(describeApiError(failure), response.status, code);
    throw failure;
  }
  if (
    method !== "GET" &&
    typeof payload.message === "string" &&
    payload.message.trim()
  )
    notifySuccess(payload.message);
  return { data: payload.data, meta: asRecord(payload.meta) };
}

export const api = {
  async get<T>(path: string, query?: Query): Promise<T> {
    return (await request("GET", path, undefined, query)).data as T;
  },
  async list<T>(path: string, query?: Query): Promise<Paged<T>> {
    const { data, meta } = await request("GET", path, undefined, query);
    const items = Array.isArray(data) ? (data as T[]) : [];
    return {
      items,
      total: Number(meta?.total ?? items.length),
      limit: Number(meta?.limit ?? items.length),
      offset: Number(meta?.offset ?? 0),
    };
  },
  async post<T>(path: string, body?: unknown): Promise<T> {
    return (await request("POST", path, body ?? undefined)).data as T;
  },
  async put<T>(path: string, body: unknown): Promise<T> {
    return (await request("PUT", path, body)).data as T;
  },
  async patch<T>(path: string, body: unknown): Promise<T> {
    return (await request("PATCH", path, body)).data as T;
  },
  async delete<T>(path: string): Promise<T> {
    return (await request("DELETE", path)).data as T;
  },
  /** Sends one file as multipart form data, with any extra text fields. */
  async upload<T>(
    path: string,
    file: File,
    fields: Record<string, string> = {},
    method: "POST" | "PUT" = "POST",
  ): Promise<T> {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append("file", file);
    return (await request(method, path, form)).data as T;
  },
};

/** Loads every page of a list, up to `max` rows. */
export async function listAll<T>(
  path: string,
  query: Query = {},
  max = 1000,
): Promise<T[]> {
  const limit = 200;
  const out: T[] = [];
  for (let offset = 0; offset < max; offset += limit) {
    const page = await api.list<T>(path, { ...query, limit, offset });
    out.push(...page.items);
    if (out.length >= page.total || page.items.length < limit) break;
  }
  return out;
}

/** A plain message for each error code. Falls back to the API's own message. */
export function describeApiError(
  reason: unknown,
  fallback = "Something went wrong. Try again.",
): string {
  if (!(reason instanceof ApiError))
    return reason instanceof Error ? reason.message : fallback;
  switch (reason.code) {
    case "SLOT_UNAVAILABLE":
      return "That time has just been taken. Pick another time from the list.";
    case "WINDOW_TOO_SOON":
      return "That date is too soon to book online. Pick a later date.";
    case "TECHNICIAN_NOT_ELIGIBLE":
      return "That technician is no longer free for this time. Pick another technician.";
    case "INSURANCE_NOT_VERIFIED":
      return "Verify insurance for every test before confirming.";
    case "HOLD_EXPIRED":
      return "The held time was released. Move the order to a new time first.";
    case "VERSION_CONFLICT":
      // Only order screens reload by themselves. The API names what changed on the others.
      return !reason.message || /\border\b/.test(reason.message)
        ? "Someone else changed this order. It has been reloaded; check it and try again."
        : reason.message;
    case "ORDER_INVALID_STATE":
      return (
        reason.message || "This order can't be changed in its current state."
      );
    case "UNAUTHENTICATED":
      return "Your session has ended. Sign in again.";
    case "FORBIDDEN":
      return "You don't have permission to do that.";
    case "NOT_FOUND":
      return "That record was not found.";
    case "CONFLICT_UNIQUE":
      return "A record with these details already exists.";
    case "ROLE_PROTECTED":
      return "Built-in roles can't be deleted.";
    case "IN_USE":
      return (
        reason.message || "This record is still in use, so it can't be removed."
      );
    case "SIGNER_NOT_ALLOWED":
      return reason.message || "Someone else signs this report.";
    case "LICENCE_INVALID":
      return (
        reason.message ||
        "Your licence details are missing or expired. Ask an administrator to update them."
      );
    case "RATE_LIMITED":
      return "Too many requests. Wait a moment and try again.";
    case "NETWORK":
      return reason.message;
    default:
      return reason.status >= 500
        ? "The server had a problem. Try again in a moment."
        : reason.message || fallback;
  }
}
