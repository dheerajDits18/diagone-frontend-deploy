"use client";
import { replaceTo } from "@/context/Router";


import * as React from "react";
import type { Permission, RoleDefinition, RoleKey, RoleScope } from "@/types/rbac";
import { BUILT_IN_ROLES, can as canFn, viewOf, type ViewKey } from "@/lib/rbac";
import { useData } from "@/context/DataStore";
import {
  changePassword as changePasswordWithApi,
  impersonateUser,
  isAuthApiConfigured,
  requestPasswordReset,
  refreshApiSession,
  resetPassword as resetPasswordWithApi,
  restoreApiSession,
  signInWithApi,
  signOutFromApi,
  stopImpersonating as stopImpersonatingWithApi,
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
  setRole: (role: RoleKey) => void;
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
  lockReason: "timeout" | "signout";
  extendSession: () => void;
  signOutNow: () => void;
  unlock: () => void;
}

const AuthCtx = React.createContext<AuthState | null>(null);
const ROLE_KEY = "diagone-demo-role";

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
  const [roleKey, setRoleState] = React.useState<RoleKey>(() => {
    if (isAuthApiConfigured) return "clinic";
    try {
      const saved = window.localStorage.getItem(ROLE_KEY);
      if (saved) return saved;
    } catch {
      /* ignore */
    }
    return "clinic";
  });
  const [apiRole, setApiRole] = React.useState<RoleDefinition | null>(null);
  const [apiAuthenticated, setApiAuthenticated] = React.useState(false);
  const [isImpersonating, setIsImpersonating] = React.useState(false);
  const [authReady, setAuthReady] = React.useState(!isAuthApiConfigured);
  const [expiresAt, setExpiresAt] = React.useState(() => Date.now() + SESSION_TIMEOUT_MS);
  const [locked, setLocked] = React.useState(isAuthApiConfigured);
  const [lockReason, setLockReason] = React.useState<"timeout" | "signout">("signout");
  const rolesRef = React.useRef(data.roles);
  React.useEffect(() => {
    rolesRef.current = data.roles;
  }, [data.roles]);

  // Roles are dynamic: if the saved role was deleted, fall back to clinic staff.
  const def = apiRole ?? data.roles.find((r) => r.key === roleKey) ?? data.roles.find((r) => r.key === "clinic") ?? BUILT_IN_ROLES.clinic;
  const role = viewOf(def);

  const applyApiProfile = React.useCallback((profile: AuthProfile, impersonating = false): string => {
    const nextRole = roleFromProfile(profile, rolesRef.current);
    setApiRole(nextRole);
    setRoleState(nextRole.key);
    setApiAuthenticated(true);
    setIsImpersonating(impersonating);
    setLocked(false);
    setExpiresAt(Date.now() + SESSION_TIMEOUT_MS);
    return nextRole.home;
  }, []);

  React.useEffect(() => {
    if (!isAuthApiConfigured) return;
    let active = true;
    restoreApiSession()
      .then((profile) => {
        if (active) applyApiProfile(profile, profile.isImpersonating === true);
      })
      .catch(() => {
        if (!active) return;
        setApiRole(null);
        setApiAuthenticated(false);
        setIsImpersonating(false);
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
      void sessionCheck.catch(() => {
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

  const setRole = React.useCallback(
    (next: RoleKey) => {
      if (apiAuthenticated) return;
      if (next === def.key) return;
      const nextDef = data.roles.find((r) => r.key === next);
      if (!nextDef) return;
      try {
        window.localStorage.setItem(ROLE_KEY, next);
      } catch {
        /* ignore */
      }
      data.log("session", "Role switched", `Signed in as ${nextDef.persona.name} (${nextDef.label}).`);
      setRoleState(next);
      setExpiresAt(Date.now() + SESSION_TIMEOUT_MS);
    },
    [apiAuthenticated, def.key, data],
  );

  const value: AuthState = {
    role,
    roleKey: def.key,
    def,
    isSuperAdmin: def.isSuperAdmin,
    authReady,
    apiAuthenticated,
    isImpersonating,
    setRole,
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
    unlock: () => {
      setLocked(false);
      setExpiresAt(Date.now() + SESSION_TIMEOUT_MS);
      data.log("session", "Signed in", "Signed in with password and two-factor code.");
    },
  };

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = React.useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
