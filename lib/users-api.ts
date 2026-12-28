"use client";

import * as React from "react";
import { adminApi, type RoleWithCount } from "@/lib/admin-api";
import { api, ApiError, describeApiError, type Paged } from "@/lib/api";
import { useLoad } from "@/lib/use-load";
import type { InvitationResult } from "@/types/auth";
import type { AppUser, AuditEvent, SignerLicence } from "@/types/domain";

/** A user as `/users` returns it: the domain user plus the role's label and the practice links. */
export type ApiUser = AppUser & {
  roleKey: string;
  roleLabel: string;
  practiceId?: string;
  referringProviderId?: string;
};

/** The fields the user form sends. The API checks them again, including the links each role needs. */
export interface UserInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  officePhone?: string;
  officeExt?: string;
  title?: string;
  roleKey: string;
  state?: string;
  city?: string;
  locationIds: string[];
  primaryLocationId?: string;
  practiceId?: string;
  referringProviderId?: string;
  technicianId?: string;
  /** L3: needed to sign as the lab's specialist. null removes it. */
  licence?: SignerLicence | null;
}

export interface UserQuery {
  q?: string;
  roleKey?: string;
  status?: "active" | "inactive";
  limit: number;
  offset: number;
}

export interface AuditQuery {
  q?: string;
  actorUserId?: string;
  entityId?: string;
  limit: number;
  offset: number;
}

/**
 * The company's users (`user:manage`). The API scopes every call to the caller's company and answers 404
 * for anyone else's user. A create or resend reply says whether the set-password link was really emailed,
 * and that message is shown as it is: the screen never claims an email went out by itself.
 */
export const usersApi = {
  list: (query: UserQuery) => api.list<ApiUser>("users", { ...query }),
  get: (id: string) => api.get<ApiUser>(`users/${encodeURIComponent(id)}`),
  create: (input: UserInput) => api.post<ApiUser>("users", input),
  update: (
    id: string,
    input: Partial<UserInput> & { status?: "active" | "inactive" },
  ) => api.patch<ApiUser>(`users/${encodeURIComponent(id)}`, input),
  /** A new 72-hour set-password link. Earlier unused links for the account stop working. */
  resendInvitation: (id: string) =>
    api.post<InvitationResult>(
      `users/${encodeURIComponent(id)}/resend-invitation`,
    ),
  /** The company's activity log, newest first (`audit:view`). */
  audit: (query: AuditQuery) => api.list<AuditEvent>("audit", { ...query }),
};

/** One page of users for the filters given. */
export function useUsers(query: UserQuery) {
  const key = `users:${query.q ?? ""}:${query.roleKey ?? ""}:${query.status ?? ""}:${query.limit}:${query.offset}`;
  const load = useLoad<Paged<ApiUser>>(key, () => usersApi.list(query));
  return {
    status: load.status,
    page: load.data ?? null,
    error:
      load.status === "error"
        ? describeApiError(load.error, "The users could not be loaded.")
        : null,
    reload: load.reload,
  };
}

/** One user. A 404 means the user does not exist or belongs to another company; both show as not found. */
export function useUser(id: string) {
  const load = useLoad<ApiUser>(`user:${id}`, () => usersApi.get(id));
  const notFound = load.error instanceof ApiError && load.error.status === 404;
  return {
    status: (load.status === "error" && notFound ? "notfound" : load.status) as
      "idle" | "loading" | "ready" | "error" | "notfound",
    user: load.data ?? null,
    error:
      load.status === "error"
        ? describeApiError(load.error, "The user could not be loaded.")
        : null,
    reload: load.reload,
    setUser: load.mutate,
  };
}

/** One page of the activity log. A null query loads nothing (for someone without `audit:view`). */
export function useAudit(query: AuditQuery | null) {
  const key = query
    ? `audit:${query.q ?? ""}:${query.actorUserId ?? ""}:${query.entityId ?? ""}:${query.limit}:${query.offset}`
    : null;
  const load = useLoad<Paged<AuditEvent>>(key, () => usersApi.audit(query!));
  return {
    status: load.status,
    page: load.data ?? null,
    error:
      load.status === "error"
        ? describeApiError(load.error, "The activity log could not be loaded.")
        : null,
    reload: load.reload,
  };
}

/** The roles a company user can be given: the company's own and the built-ins, never the Super Admin role. */
export function useCompanyRoles() {
  const load = useLoad<RoleWithCount[]>("company-roles", () =>
    adminApi.roles(),
  );
  return {
    status: load.status,
    roles: (load.data ?? []).filter(
      (r) => r.kind !== "platform" && !r.isSuperAdmin,
    ),
    error:
      load.status === "error"
        ? describeApiError(load.error, "The roles could not be loaded.")
        : null,
    reload: load.reload,
  };
}

/** The value after it has stopped changing for `ms`, so typing in a search box sends one request. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [settled, setSettled] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}
