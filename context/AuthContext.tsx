"use client";
import { replaceTo } from "@/context/Router";

import * as React from "react";
import {
  ROLE_KINDS,
  type Permission,
  type RoleDefinition,
  type RoleKey,
  type RoleScope,
} from "@/types/rbac";
import { can as canFn, viewOf, type ViewKey } from "@/lib/rbac";
import { homeOf, NO_FEATURES } from "@/lib/routes";
import { PLATFORM_FEATURES, type PlatformFeatures } from "@/types/domain";
import {
  openSessionSync,
  type SessionMessage,
  type SessionSync,
} from "@/lib/session-sync";
import { useData } from "@/context/DataStore";
import {
  changePassword as changePasswordWithApi,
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
  /** The signed-in user's company, from the session profile. Null for a Super Admin, who belongs to none. */
  company: SessionCompany | null;
  /** Unfinished screens the Super Admin has switched on, from the session profile (SA14). */
  features: PlatformFeatures;
  authReady: boolean;
  apiAuthenticated: boolean;
  isImpersonating: boolean;
  signIn: (email: string, password: string) => Promise<string>;
  /** Resolves to the API's message, which says whether a reset email is on its way. */
  forgotPassword: (email: string) => Promise<string | undefined>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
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

export type LockReason = "timeout" | "signout" | "unavailable" | "norole";
export interface SessionCompany {
  id: string;
  name: string;
}

function companyFromProfile(profile: AuthProfile): SessionCompany | null {
  const company = record(profile.company);
  const id = text(company.id);
  const name = text(company.name);
  return id && name ? { id, name } : null;
}

/** Anything but a clear "on" is off, so an older API never shows an unfinished screen. */
function featuresFromProfile(profile: AuthProfile): PlatformFeatures {
  const sent = record(profile.features);
  const features = { ...NO_FEATURES };
  for (const key of PLATFORM_FEATURES) features[key] = sent[key] === true;
  return features;
}

export interface PendingLink {
  token: string;
  invite: boolean;
}

/** Waits before each extra try of the first session check when it keeps losing refresh races. */
const RESTORE_RACE_DELAYS_MS = [1000, 2000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** True when the error says nothing about the session: a lost refresh race, a rate limit or an unreachable API. */
function sessionMayBeAlive(reason: unknown): boolean {
  if (reason instanceof AuthApiError)
    return (
      reason.code === "REFRESH_RACE" ||
      reason.status === 429 ||
      reason.status >= 500
    );
  return reason instanceof TypeError; // fetch failed: network down
}

/** Reads a reset or invitation link from the address. Only /reset-password links count. */
function readPendingLink(): PendingLink | null {
  if (
    typeof window === "undefined" ||
    window.location.pathname !== "/reset-password"
  )
    return null;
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
      const race =
        reason instanceof AuthApiError && reason.code === "REFRESH_RACE";
      if (!race || attempt >= RESTORE_RACE_DELAYS_MS.length) throw reason;
      await sleep(RESTORE_RACE_DELAYS_MS[attempt]);
    }
  }
}

const AuthCtx = React.createContext<AuthState | null>(null);

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** The API's profile has no usable role, so the app cannot decide what this account may see. */
export class MissingRoleError extends Error {
  constructor() {
    super("Your account has no role set up yet. Ask your administrator.");
    this.name = "MissingRoleError";
  }
}

const SCOPES: readonly RoleScope[] = [
  "practice",
  "assigned",
  "location",
  "all",
];

/**
 * The role exactly as the API sends it (F-6). Permissions, home page and the Super Admin flag come
 * only from the API: nothing is filled in from sample data or built-in roles. A home page the role
 * cannot open is replaced by the first one it can (OP8).
 */
function roleFromProfile(profile: AuthProfile): RoleDefinition {
  const user = record(profile.user);
  const role = record(profile.role);
  const key = text(role.key);
  const home = text(role.home);
  const scope = SCOPES.find((value) => value === role.scope);
  if (!key || !home || !scope || !Array.isArray(role.permissions))
    throw new MissingRoleError();

  const persona = record(role.persona);
  const userName = [text(user.firstName), text(user.lastName)]
    .filter(Boolean)
    .join(" ");
  const definition: RoleDefinition = {
    key,
    label: text(role.label) ?? key,
    shortLabel: text(role.shortLabel) ?? text(role.label) ?? key,
    description: text(role.description) ?? "",
    persona: {
      name: text(persona.name) ?? (userName || key),
      title: text(persona.title) ?? "",
      org: text(persona.org) ?? "",
      scopeId: text(persona.scopeId) ?? "",
      referringProviderId: text(persona.referringProviderId),
      technicianId: text(persona.technicianId),
    },
    permissions: role.permissions.filter(
      (permission): permission is string => typeof permission === "string",
    ) as Permission[],
    home,
    scope,
    kind:
      ROLE_KINDS.find((value) => value === role.kind) ??
      (role.isSuperAdmin === true ? "platform" : "operator"),
    isSuperAdmin: role.isSuperAdmin === true,
    shared: role.shared === true,
    builtIn: role.builtIn === true,
  };
  return {
    ...definition,
    home: homeOf(definition, featuresFromProfile(profile)) ?? home,
  };
}

/** Stands in while nobody is signed in: no permissions, so nothing is allowed. */
const SIGNED_OUT_ROLE: RoleDefinition = {
  key: "signed-out",
  label: "Signed out",
  shortLabel: "Signed out",
  description: "",
  persona: { name: "", title: "", org: "", scopeId: "" },
  permissions: [],
  home: "dashboard",
  scope: "practice",
  kind: "practice",
  isSuperAdmin: false,
  shared: false,
  builtIn: false,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const data = useData();
  const [apiRole, setApiRole] = React.useState<RoleDefinition | null>(null);
  const [company, setCompany] = React.useState<SessionCompany | null>(null);
  const [features, setFeatures] = React.useState(NO_FEATURES);
  const [apiAuthenticated, setApiAuthenticated] = React.useState(false);
  const [isImpersonating, setIsImpersonating] = React.useState(false);
  const [authReady, setAuthReady] = React.useState(false);
  const [expiresAt, setExpiresAt] = React.useState(
    () => Date.now() + SESSION_TIMEOUT_MS,
  );
  const [locked, setLocked] = React.useState(true);
  const [lockReason, setLockReason] = React.useState<LockReason>("signout");
  // Read once on load. The effect below takes the token out of the address bar.
  const [pendingLink, setPendingLink] = React.useState<PendingLink | null>(
    readPendingLink,
  );
  const clearPendingLink = React.useCallback(() => setPendingLink(null), []);
  React.useEffect(() => {
    if (pendingLink) window.history.replaceState(null, "", "/login");
    // Only on load: the link is read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const def = apiRole ?? SIGNED_OUT_ROLE;
  const role = viewOf(def);

  const applyApiProfile = React.useCallback(
    (profile: AuthProfile, impersonating = false): string => {
      const nextRole = roleFromProfile(profile);
      setApiRole(nextRole);
      setCompany(companyFromProfile(profile));
      setFeatures(featuresFromProfile(profile));
      setApiAuthenticated(true);
      setIsImpersonating(impersonating);
      setLocked(false);
      setExpiresAt(Date.now() + SESSION_TIMEOUT_MS);
      return nextRole.home;
    },
    [],
  );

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
        else if (reason instanceof MissingRoleError) setLockReason("norole");
        setLocked(true);
        replaceTo("login");
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, [applyApiProfile]);

  // Keep the data store's actor in sync for audit attribution.
  React.useEffect(() => {
    data.setActor({ name: def.persona.name, roleLabel: def.shortLabel });
  }, [data, def]);

  // Tabs share activity and sign-outs (FE-3): the session ends only when every tab has been idle.
  const syncRef = React.useRef<SessionSync | null>(null);
  const onSyncRef = React.useRef<(message: SessionMessage) => void>(
    () => undefined,
  );
  React.useEffect(() => {
    const sync = openSessionSync((message) => onSyncRef.current(message));
    syncRef.current = sync;
    return () => {
      sync.close();
      syncRef.current = null;
    };
  }, []);
  const shareActivity = React.useCallback(
    (at: number) => syncRef.current?.post({ type: "activity", at }),
    [],
  );

  /** Shows the sign-in screen in this tab only. The API and the other tabs are handled by the caller. */
  const lockHere = React.useCallback((reason: LockReason) => {
    setLockReason(reason);
    setLocked(true);
    replaceTo("login");
    setApiAuthenticated(false);
    setApiRole(null);
    setIsImpersonating(false);
  }, []);

  React.useEffect(() => {
    onSyncRef.current = (message) => {
      if (message.type === "activity") {
        if (!locked)
          setExpiresAt((current) =>
            Math.max(current, message.at + SESSION_TIMEOUT_MS),
          );
      } else if (message.type === "signout") {
        // Another tab ended the session and already told the API.
        if (!locked) lockHere(message.reason);
      } else if (locked && !pendingLink) {
        // Another tab signed in: the cookies are shared, so this tab can pick up the same session.
        void restoreApiSession()
          .then((profile) =>
            applyApiProfile(profile, profile.isImpersonating === true),
          )
          .catch(() => undefined);
      }
    };
  }, [applyApiProfile, lockHere, locked, pendingLink]);

  const extendSession = React.useCallback(() => {
    const now = Date.now();
    setExpiresAt(now + SESSION_TIMEOUT_MS);
    shareActivity(now);
    if (apiAuthenticated) {
      const sessionCheck = isImpersonating
        ? restoreApiSession()
        : refreshApiSession();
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
  }, [apiAuthenticated, isImpersonating, shareActivity]);

  const signIn = React.useCallback(
    async (email: string, password: string) => {
      const profile = await signInWithApi(email, password);
      const home = applyApiProfile(profile);
      syncRef.current?.post({ type: "signin" });
      data.log("session", "Signed in", "Authenticated with the Diagone API.");
      return home;
    },
    [applyApiProfile, data],
  );

  const forgotPassword = React.useCallback(
    (email: string) => requestPasswordReset(email),
    [],
  );
  const resetPassword = React.useCallback(
    (token: string, newPassword: string) =>
      resetPasswordWithApi(token, newPassword),
    [],
  );
  const changePassword = React.useCallback(
    (currentPassword: string, newPassword: string) =>
      changePasswordWithApi(currentPassword, newPassword),
    [],
  );
  const stopImpersonating = React.useCallback(async () => {
    const profile = await stopImpersonatingWithApi();
    applyApiProfile(profile);
    data.log(
      "session",
      "Impersonation ended",
      "Returned to the administrator session.",
    );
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
        shareActivity(now);
      }
    };
    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    events.forEach((e) =>
      window.addEventListener(e, onActivity, { passive: true }),
    );
    return () =>
      events.forEach((e) => window.removeEventListener(e, onActivity));
  }, [locked, shareActivity]);

  React.useEffect(() => {
    if (locked) return;
    const id = window.setInterval(() => {
      // Every tab's activity moves expiresAt, so reaching it means all tabs were idle.
      if (Date.now() >= expiresAt) {
        if (apiAuthenticated) void signOutFromApi().catch(() => undefined);
        lockHere("timeout");
        syncRef.current?.post({ type: "signout", reason: "timeout" });
        data.log(
          "session",
          "Session timed out",
          "Automatic logoff after 15 minutes idle.",
        );
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [apiAuthenticated, expiresAt, locked, data, lockHere]);

  const value: AuthState = {
    role,
    roleKey: def.key,
    def,
    isSuperAdmin: def.isSuperAdmin,
    company: apiAuthenticated ? company : null,
    features: apiAuthenticated ? features : NO_FEATURES,
    authReady,
    apiAuthenticated,
    isImpersonating,
    signIn,
    forgotPassword,
    resetPassword,
    changePassword,
    stopImpersonating,
    can: (p) => canFn(def, p),
    expiresAt,
    locked,
    lockReason,
    pendingLink,
    clearPendingLink,
    extendSession,
    signOutNow: () => {
      if (apiAuthenticated) void signOutFromApi().catch(() => undefined);
      lockHere("signout");
      syncRef.current?.post({ type: "signout", reason: "signout" });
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
