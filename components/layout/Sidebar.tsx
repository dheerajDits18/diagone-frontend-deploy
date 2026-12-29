"use client";

import * as React from "react";
import { Building2, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useRouter, RouteLink } from "@/context/Router";
import { ROUTES, routeAllowed, type NavGroup } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/tooltip";
import { NAV_ICONS } from "./icons";
import { Logo } from "./Logo";
import { AuthActions } from "./AuthActions";

const FOOT_BTN =
  "size-8 rounded-[9px] text-subtle hover:bg-surface hover:text-ink";
const GROUPS: NavGroup[] = ["main", "admin"];

export function Sidebar({
  collapsed,
  mobile,
}: {
  mobile?: boolean;
  collapsed: boolean;
}) {
  const { def, features, signOutNow, company, isSuperAdmin, apiAuthenticated } =
    useAuth();
  const { match } = useRouter();
  const active = match.def?.nav ? match.def.id : match.def?.navParent;

  // The doctor's pending-report count came from sample orders. It returns with the report flow, from the API.
  const orderBadge = 0;

  const badge = (b?: string) => (b === "orders" ? orderBadge : 0);

  const initial = def.persona.name.replace("Dr. ", "")[0];
  // The company card shows the signed-in company from the session (U2); a Super Admin works on the platform.
  const workspace = apiAuthenticated
    ? (company?.name ?? (isSuperAdmin ? "Diagone platform" : null))
    : null;

  return (
    <aside
      className={cn(
        "relative z-40 shrink-0 flex-col border-r border-side-line bg-navy text-side-text transition-[width] duration-200 ease-out",
        mobile ? "flex h-full w-full" : "sticky top-0 hidden h-screen md:flex",
        !mobile && (collapsed ? "w-[84px]" : "w-[272px]"),
      )}
    >
      <div
        className={cn(
          "relative flex h-[72px] shrink-0 items-center overflow-hidden",
          collapsed ? "justify-center px-3" : "px-[1.35rem]",
        )}
      >
        <RouteLink
          to={`${def.home}`}
          aria-label="Diagone home"
          className="relative z-[1] shrink-0 rounded-md px-1 outline-none focus-visible:ring-[0.2rem] focus-visible:ring-primary/25"
        >
          <Logo collapsed={collapsed} tone="brand" />
        </RouteLink>
        <svg
          viewBox="0 0 272 22"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-1.5 h-[22px] w-full opacity-40"
          aria-hidden
        >
          <path
            className="side-ecg"
            pathLength={1}
            d="M0 13h96l8-9 10 17 8-12 6 4h144"
            fill="none"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {workspace && !collapsed && (
        <div className="mx-4 mb-2 mt-1 flex items-center gap-[0.65rem] rounded-[14px] border border-side-line bg-surface px-3 py-2.5 shadow-card">
          <span className="grid size-8 shrink-0 place-items-center rounded-ctl-sm bg-primary-soft text-primary-text">
            {isSuperAdmin ? (
              <ShieldCheck className="size-4" aria-hidden />
            ) : (
              <Building2 className="size-4" aria-hidden />
            )}
          </span>
          <span className="min-w-0">
            <b
              className="block truncate text-[13px] font-semibold leading-tight text-ink"
              title={workspace}
            >
              {workspace}
            </b>
            <span className="text-[11.5px] text-side-muted">
              {isSuperAdmin ? "Platform admin" : def.label}
            </span>
          </span>
        </div>
      )}

      <nav
        className="flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4 [scrollbar-color:var(--color-side-line)_transparent]"
        aria-label="Main"
      >
        {GROUPS.map((g, gi) => {
          const items = ROUTES.filter(
            (r) => r.nav?.group === g && routeAllowed(r, def, features),
          );
          if (!items.length) return null;
          return (
            <div key={g}>
              {!collapsed ? (
                <p className="whitespace-nowrap px-3 pb-[0.4rem] pt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-side-muted">
                  {g === "main" ? "Workspace" : "Administration"}
                </p>
              ) : (
                <div
                  className={cn(
                    "mx-2 border-t border-side-line",
                    gi > 0 ? "my-3" : "mb-2 mt-1",
                  )}
                />
              )}
              <div className="space-y-0.5">
                {items.map((r) => {
                  const Icon = NAV_ICONS[r.nav!.icon];
                  const isActive = active === r.id;
                  const count = badge(r.nav!.badge);
                  const link = (
                    <RouteLink
                      key={r.id}
                      to={`${r.id}`}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-[11px] px-3 py-[0.6rem] text-[14.5px] font-medium outline-none transition-colors focus-visible:ring-[0.2rem] focus-visible:ring-primary/25",
                        isActive
                          ? "bg-navy-active font-semibold text-primary-text"
                          : "text-side-text hover:bg-navy-2 hover:text-ink",
                        collapsed && "justify-center px-0 py-2.5",
                      )}
                    >
                      {Icon && (
                        <Icon
                          className={cn(
                            "size-5 shrink-0",
                            isActive ? "opacity-100" : "opacity-85",
                          )}
                          strokeWidth={1.75}
                          aria-hidden
                        />
                      )}
                      {!collapsed && (
                        <span className="flex-1 truncate">{r.nav!.label}</span>
                      )}
                      {!collapsed && count > 0 && (
                        <span className="num rounded-full bg-coral px-[0.5rem] py-[0.08rem] text-[11px] font-semibold text-deep">
                          {count}
                        </span>
                      )}
                      {collapsed && count > 0 && (
                        <span
                          className="absolute right-3 top-1.5 size-2 rounded-full bg-coral"
                          aria-hidden
                        />
                      )}
                    </RouteLink>
                  );
                  return collapsed ? (
                    <Tooltip key={r.id} content={r.nav!.label} side="right">
                      {link}
                    </Tooltip>
                  ) : (
                    link
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className={cn("shrink-0", collapsed ? "px-3 pb-4" : "px-4 pb-4")}>
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-2xl border border-side-line bg-[linear-gradient(150deg,var(--color-primary-soft),var(--color-surface-2))] p-3 text-ink",
            collapsed && "flex-col p-2",
          )}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-[13px] font-semibold text-white">
            {initial}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold leading-tight">
                {def.persona.name}
              </p>
              <p className="mt-0.5 truncate text-[11.5px] leading-tight text-subtle">
                {def.label}
              </p>
            </div>
          )}
          <div
            className={cn("flex items-center gap-0.5", collapsed && "flex-col")}
          >
            <AuthActions part="password" buttonClassName={FOOT_BTN} />
            <button
              type="button"
              onClick={signOutNow}
              aria-label="Sign out"
              title="Sign out"
              className={cn(
                "grid shrink-0 place-items-center transition",
                FOOT_BTN,
              )}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
