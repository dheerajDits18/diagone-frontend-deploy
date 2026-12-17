"use client";

import * as React from "react";
import { matchRoute, type RouteMatch } from "@/lib/routes";

interface RouterState {
  match: RouteMatch;
  navigate: (hash: string) => void;
  back: () => void;
}

const RouterCtx = React.createContext<RouterState | null>(null);

function readHash() {
  return typeof window === "undefined" ? "" : window.location.hash.replace(/^#/, "");
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [hash, setHash] = React.useState(readHash);

  React.useEffect(() => {
    const onChange = () => {
      setHash(readHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  const navigate = React.useCallback((next: string) => {
    const clean = next.replace(/^#/, "");
    if (clean === readHash()) return;
    window.location.hash = clean;
  }, []);

  const value = React.useMemo<RouterState>(
    () => ({ match: matchRoute(hash), navigate, back: () => window.history.back() }),
    [hash, navigate],
  );
  return <RouterCtx.Provider value={value}>{children}</RouterCtx.Provider>;
}

export function useRouter(): RouterState {
  const ctx = React.useContext(RouterCtx);
  if (!ctx) throw new Error("useRouter must be used inside RouterProvider");
  return ctx;
}

/** Anchor that routes through the hash router. */
export function RouteLink({ to, className, children, ...rest }: { to: string; className?: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <a href={`#${to}`} className={className} {...rest}>
      {children}
    </a>
  );
}
