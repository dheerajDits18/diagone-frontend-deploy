"use client";
import { replaceTo } from "@/context/Router";


import * as React from "react";
import type { Permission, RoleDefinition, RoleKey, RoleScope } from "@/types/rbac";
import { BUILT_IN_ROLES, can as canFn, viewOf, type ViewKey } from "@/lib/rbac";
import { useData } from "@/context/DataStore";
import {
  changePassword as changePasswordWithApi,
  impersonateUser,
  requestPasswordReset,
  refreshApiSession,
  resetPassword as resetPasswordWithApi,
  restoreApiSession,
  signInWithApi,
  signOutFromApi,
  stopImpersonating as stopImpersonatingWithApi,
  AuthApiError,
  type AuthProfile,
} from "@/lib/auth-api";

/** Idle timeout for the simulated session (HIPAA-style automatic logoff). */
export const SESSION_TIMEOUT_MS = 15 * 60 * 1000;
export const SESSION_WARNING_MS = 2 * 60 * 1000;

interface AuthState {
  /** The portal experience (screen set) of the signed-in role. Custom roles map onto one of the four. */
  role: ViewKey;
  /** The signed-in role's key: a built-in key or a custom role created by a Super Admin. */
  roleKey: RoleKey;
  def: RoleDefinition;
  isSuperAdmin: boolean;
  authReady: boolean;
  apiAuthenticated: boolean;
  isImpersonating: boolean;
  signIn: (email: string, password: string) => Promise<string>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  impersonate: (userId: string) => Promise<void>;
  stopImpersonating: () => Promise<void>;
  /** Live permission check: reads the role from the data store, so edits apply at once. */
  can: (p: Permission) => boolean;
  /** Epoch ms when the session expires without activity. */
  expiresAt: number;
  locked: boolean;
  lockReason: LockReason;
  /** A one-time reset or invitation link opened in this tab, held in memory (never in the address bar). */
  pendingLink: PendingLink | null;
  clearPendingLink: () => void;
  extendSession: () => void;
  signOutNow: () => void;
}

export type LockReason = "timeout" | "signout" | "unavailable";
export interface PendingLink {
  token: string;
  invite: boolean;
}

/** Waits before each extra try of the first session check when it keeps losing refresh races. */
const RESTORE_RACE_DELAYS_MS = [1000, 2000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** True when the error says nothing about the session: a lost refresh race, a rate limit or an unreachable API. */
function sessionMayBeAlive(reason: unknown): boolean {
  if (reason instanceof AuthApiError) return reason.code === "REFRESH_RACE" || reason.status === 429 || reason.status >= 500;
  return reason instanceof TypeError; // fetch failed: network down
}

/** Reads a reset or invitation link from the address. Only /reset-password links count. */
function readPendingLink(): PendingLink | null {
  if (typeof window === "undefined" || window.location.pathname !== "/reset-password") return null;
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  return token ? { token, invite: params.get("invite") === "1" } : null;
}

/** The first session check. Retries a lost refresh race twice more, waiting longer each time. */
async function restoreWithRetry(): Promise<AuthProfile> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await restoreApiSession();
    } catch (reason) {
      const race = reason instanceof AuthApiError && reason.code === "REFRESH_RACE";
      if (!race || attempt >= RESTORE_RACE_DELAYS_MS.length) throw reason;
      await sleep(RESTORE_RACE_DELAYS_MS[attempt]);
    }
  }
}

const AuthCtx = React.createContext<AuthState | null>(null);

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? value as Record<string, unknown> : {};
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function roleFromProfile(profile: AuthProfile, localRoles: RoleDefinition[]): RoleDefinition {
  const user = record(profile.user);
  const role = record(profile.role);
  const roleKey = text(profile.roleKey) ?? text(role.key) ?? text(user.roleKey) ?? text(profile.role);
  if (!roleKey) throw new Error("The API profile did not include a role key.");

  const base = localRoles.find((item) => item.key === roleKey) ?? BUILT_IN_ROLES[roleKey as keyof typeof BUILT_IN_ROLES];
  const persona = record(profile.persona ?? role.persona);
  const userName = text(user.name) ?? [text(user.firstName), text(user.lastName)].filter(Boolean).join(" ");
  const scopeValue = role.scope ?? base?.scope;
  const scope: RoleScope = scopeValue === "practice" || scopeValue === "assigned" || scopeValue === "location" || scopeValue === "all"
    ? scopeValue
    : "practice";
  const permissionsValue = profile.permissions ?? role.permissions;
  const permissions = Array.isArray(permissionsValue)
    ? permissionsValue.filter((permission): permission is string => typeof permission === "string") as Permission[]
    : base?.permissions ?? [];

  return {
    key: roleKey,
    label: text(role.label) ?? base?.label ?? roleKey,
    shortLabel: text(role.shortLabel) ?? base?.shortLabel ?? text(role.label) ?? roleKey,
    description: text(role.description) ?? base?.description ?? "",
    persona: {
      name: text(persona.name) ?? userName ?? base?.persona.name ?? roleKey,
      title: text(persona.title) ?? base?.persona.title ?? "",
      org: text(persona.org) ?? base?.persona.org ?? "",
      scopeId: text(persona.scopeId) ?? base?.persona.scopeId ?? "",
      referringProviderId: text(persona.referringProviderId) ?? base?.persona.referringProviderId,
      technicianId: text(persona.technicianId) ?? base?.persona.technicianId,
    },
    permissions,
    home: text(role.home) ?? base?.home ?? "dashboard",
    scope,
    isSuperAdmin: role.isSuperAdmin === true || roleKey === "superadmin" || base?.isSuperAdmin === true,
    builtIn: base?.builtIn ?? false,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const data = useData();
  const [apiRole, setApiRole] = React.useState<RoleDefinition | null>(null);
  const [apiAuthenticated, setApiAuthenticated] = React.useState(false);
  const [isImpersonating, setIsImpersonating] = React.useState(false);
  const [authReady, setAuthReady] = React.useState(false);
  const [expiresAt, setExpiresAt] = React.useState(() => Date.now() + SESSION_TIMEOUT_MS);
  const [locked, setLocked] = React.useState(true);
  const [lockReason, setLockReason] = React.useState<LockReason>("signout");
  // Read once on load. The effect below takes the token out of the address bar.
  const [pendingLink, setPendingLink] = React.useState<PendingLink | null>(readPendingLink);
  const clearPendingLink = React.useCallback(() => setPendingLink(null), []);
  React.useEffect(() => {
    if (pendingLink) window.history.replaceState(null, "", "/login");
    // Only on load: the link is read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const rolesRef = React.useRef(data.roles);
  React.useEffect(() => {
    rolesRef.current = data.roles;
  }, [data.roles]);

  const def = apiRole ?? BUILT_IN_ROLES.clinic;
  const role = viewOf(def);

  const applyApiProfile = React.useCallback((profile: AuthProfile, impersonating = false): string => {
    const nextRole = roleFromProfile(profile, rolesRef.current);
    setApiRole(nextRole);
    setApiAuthenticated(true);
    setIsImpersonating(impersonating);
    setLocked(false);
    setExpiresAt(Date.now() + SESSION_TIMEOUT_MS);
    return nextRole.home;
  }, []);

  React.useEffect(() => {
    let active = true;
    restoreWithRetry()
      .then((profile) => {
        if (active) applyApiProfile(profile, profile.isImpersonating === true);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setApiRole(null);
        setApiAuthenticated(false);
        setIsImpersonating(false);
        // The server keeps the cookies when the API is unreachable, so a reload can restore the session later.
        if (sessionMayBeAlive(reason)) setLockReason("unavailable");
        setLocked(true);
        replaceTo("login");
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => { active = false; };
  }, [applyApiProfile]);

  // Keep the data store's actor in sync for audit attribution.
  React.useEffect(() => {
    data.setActor({ name: def.persona.name, roleLabel: def.shortLabel });
  }, [data, def]);

  const extendSession = React.useCallback(() => {
    setExpiresAt(Date.now() + SESSION_TIMEOUT_MS);
    if (apiAuthenticated) {
      const sessionCheck = isImpersonating ? restoreApiSession() : refreshApiSession();
      void sessionCheck.catch((reason: unknown) => {
        // A lost refresh race, a rate limit or an unreachable API is not a sign-out; the next check can succeed.
        if (sessionMayBeAlive(reason)) return;
        setApiAuthenticated(false);
        setApiRole(null);
        setIsImpersonating(false);
        setLockReason("timeout");
        setLocked(true);
        replaceTo("login");
      });
    }
  }, [apiAuthenticated, isImpersonating]);

  const signIn = React.useCallback(async (email: string, password: string) => {
    const profile = await signInWithApi(email, password);
    const home = applyApiProfile(profile);
    data.log("session", "Signed in", "Authenticated with the Diagone API.");
    return home;
  }, [applyApiProfile, data]);

  const forgotPassword = React.useCallback((email: string) => requestPasswordReset(email), []);
  const resetPassword = React.useCallback((token: string, newPassword: string) => resetPasswordWithApi(token, newPassword), []);
  const changePassword = React.useCallback((currentPassword: string, newPassword: string) => changePasswordWithApi(currentPassword, newPassword), []);
  const impersonate = React.useCallback(async (userId: string) => {
    if (!def.isSuperAdmin) throw new Error("Only a Super Admin can impersonate another user.");
    const profile = await impersonateUser(userId);
    applyApiProfile(profile, true);
    data.log("session", "Impersonation started", `Acting as ${roleFromProfile(profile, data.roles).persona.name}.`);
  }, [applyApiProfile, data, def.isSuperAdmin]);
  const stopImpersonating = React.useCallback(async () => {
    const profile = await stopImpersonatingWithApi();
    applyApiProfile(profile);
    data.log("session", "Impersonation ended", "Returned to the administrator session.");
  }, [applyApiProfile, data]);

  // Any user activity resets the idle timer (throttled).
  React.useEffect(() => {
    if (locked) return;
    let last = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - last > 5000) {
        last = now;
        setExpiresAt(now + SESSION_TIMEOUT_MS);
      }
    };
    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, onActivity));
  }, [locked]);

  React.useEffect(() => {
    if (locked) return;
    const id = window.setInterval(() => {
      if (Date.now() >= expiresAt) {
        setLockReason("timeout");
        setLocked(true);
        replaceTo("login");
        if (apiAuthenticated) {
          void signOutFromApi().catch(() => undefined);
          setApiAuthenticated(false);
          setApiRole(null);
          setIsImpersonating(false);
        }
        data.log("session", "Session timed out", "Automatic logoff after 15 minutes idle.");
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [apiAuthenticated, expiresAt, locked, data]);

  const value: AuthState = {
    role,
    roleKey: def.key,
    def,
    isSuperAdmin: def.isSuperAdmin,
    authReady,
    apiAuthenticated,
    isImpersonating,
    signIn,
    forgotPassword,
    resetPassword,
    changePassword,
    impersonate,
    stopImpersonating,
    can: (p) => canFn(def, p),
    expiresAt,
    locked,
    lockReason,
    pendingLink,
    clearPendingLink,
    extendSession,
    signOutNow: () => {
      setLockReason("signout");
      setLocked(true);
      replaceTo("login");
      if (apiAuthenticated) {
        void signOutFromApi().catch(() => undefined);
        setApiAuthenticated(false);
        setApiRole(null);
        setIsImpersonating(false);
      }
      data.log("session", "Signed out", "User ended the session.");
    },
  };

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = React.useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
