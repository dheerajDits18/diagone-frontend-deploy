"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter as useNextRouter } from "next/navigation";
import { matchRoute, type RouteMatch } from "@/lib/routes";

interface RouterState {
  match: RouteMatch;
  navigate: (path: string) => void;
  back: () => void;
}

const RouterCtx = React.createContext<RouterState | null>(null);

function routePath(path: string) {
  const clean = path.replace(/^#?\/+/, "").replace(/^#/, "").replace(/\/+$/, "");
  if (!clean) return "/";
  return `/${clean.split("/").map(encodeURIComponent).join("/")}`;
}

export function navigateTo(path: string) {
  const href = routePath(path);
  if (typeof window !== "undefined" && window.location.pathname !== href) {
    window.history.pushState(null, "", href);
  }
}

export function replaceTo(path: string) {
  const href = routePath(path);
  if (typeof window !== "undefined" && window.location.pathname !== href) {
    window.history.replaceState(null, "", href);
  }
}

/**
 * A screen with unsaved work can hold navigation from the menu, search and links (RouteLink, navigate).
 * The guard returns true to let the move happen; false when it has asked the person first.
 * navigateTo and replaceTo are the screen's own exits and are not held.
 */
type LeaveGuard = (to: string) => boolean;
let leaveGuard: LeaveGuard | null = null;

function allowedToLeave(to: string) {
  return !leaveGuard || leaveGuard(to);
}

/** Holds navigation away from the current screen while `guard` is set. */
export function useLeaveGuard(guard: LeaveGuard | null) {
  React.useEffect(() => {
    leaveGuard = guard;
    return () => {
      if (leaveGuard === guard) leaveGuard = null;
    };
  }, [guard]);
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const nextRouter = useNextRouter();

  React.useEffect(() => {
    const legacyHash = window.location.hash.slice(1);
    if (legacyHash) nextRouter.replace(routePath(legacyHash));
  }, [nextRouter]);

  const navigate = React.useCallback((path: string) => {
    if (!allowedToLeave(path)) return;
    nextRouter.push(routePath(path));
  }, [nextRouter]);

  const value = React.useMemo<RouterState>(
    () => ({ match: matchRoute(pathname), navigate, back: () => nextRouter.back() }),
    [pathname, navigate, nextRouter],
  );

  return <RouterCtx.Provider value={value}>{children}</RouterCtx.Provider>;
}

export function useRouter(): RouterState {
  const ctx = React.useContext(RouterCtx);
  if (!ctx) throw new Error("useRouter must be used inside RouterProvider");
  return ctx;
}

/** Link that keeps route identifiers readable in the pathname. */
export function RouteLink({ to, onClick, ...props }: Omit<React.ComponentProps<typeof Link>, "href"> & { to: string }) {
  return (
    <Link
      href={routePath(to)}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        // A new tab or window leaves this screen as it is.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        if (!allowedToLeave(to)) event.preventDefault();
      }}
      {...props}
    />
  );
}