"use client";

import * as React from "react";
import { ChevronLeft, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useRouter, RouteLink } from "@/context/Router";
import { ROUTES, routeAllowed, type NavGroup } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/tooltip";
import { NAV_ICONS } from "./icons";
import { Logo } from "./Logo";
import { AuthActions } from "./AuthActions";

const FOOT_BTN = "text-white/70 hover:bg-white/10 hover:text-white";
const GROUPS: NavGroup[] = ["main", "admin"];

export function Sidebar({
  collapsed,
  onToggle,
  mobile,
}: {
  mobile?: boolean;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { def, features, signOutNow } = useAuth();
  const { match } = useRouter();
  const active = match.def?.nav ? match.def.id : match.def?.navParent;

  // The doctor's pending-report count came from sample orders. It returns with the report flow, from the API.
  const orderBadge = 0;

  const badge = (b?: string) => (b === "orders" ? orderBadge : 0);

  const initial = def.persona.name.replace("Dr. ", "")[0];

  return (
    <aside
      className={cn(
        "relative z-40 shrink-0 flex-col border-r border-white/5 bg-navy text-white transition-[width] duration-200 ease-out",
        mobile ? "flex h-full w-full" : "sticky top-0 hidden h-screen md:flex",
        !mobile && (collapsed ? "w-[72px]" : "w-[264px]"),
      )}
    >
      <div
        className={cn(
          "flex items-center px-3 pb-4 pt-4",
          collapsed ? "justify-center" : "justify-start",
        )}
      >
        <RouteLink
          to={`${def.home}`}
          aria-label="Diagone home"
          className="shrink-0 rounded-md px-1 outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <Logo collapsed={collapsed} />
        </RouteLink>
      </div>

      {!mobile && (
        <Tooltip
          content={collapsed ? "Expand menu" : "Collapse menu"}
          side="right"
        >
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Expand menu" : "Collapse menu"}
            className="absolute -right-3 top-[26px] z-10 grid size-6 place-items-center rounded-full border border-hairline bg-surface text-ink shadow-md outline-none transition hover:scale-110 hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <ChevronLeft
              className={cn(
                "size-3.5 transition-transform duration-200",
                collapsed && "rotate-180",
              )}
            />
          </button>
        </Tooltip>
      )}

      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
        {GROUPS.map((g, gi) => {
          const items = ROUTES.filter(
            (r) => r.nav?.group === g && routeAllowed(r, def, features),
          );
          if (!items.length) return null;
          return (
            <div key={g} className={cn(gi > 0 && "mt-4")}>
              {!collapsed ? (
                <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-white/40">
                  {g === "main" ? "Workspace" : "Administration"}
                </p>
              ) : (
                gi > 0 && <div className="mx-2 mb-2 border-t border-white/10" />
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
                        "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40",
                        isActive
                          ? "bg-white/12 font-semibold text-white"
                          : "text-white/70 hover:bg-white/7 hover:text-white",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      {isActive && (
                        <span
                          className="absolute -left-3 top-2 bottom-2 w-1 rounded-r-full bg-[#5ec8f2]"
                          aria-hidden
                        />
                      )}
                      {Icon && (
                        <Icon
                          className={cn(
                            "size-[18px] shrink-0 transition-transform duration-150 group-hover:scale-110",
                            isActive && "text-[#8fdcff]",
                          )}
                          aria-hidden
                        />
                      )}
                      {!collapsed && (
                        <span className="flex-1 truncate">{r.nav!.label}</span>
                      )}
                      {!collapsed && count > 0 && (
                        <span className="num rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold leading-none">
                          {count}
                        </span>
                      )}
                      {collapsed && count > 0 && (
                        <span
                          className="absolute right-2 top-2 size-2 rounded-full bg-accent"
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

      <div className="border-t border-white/10 p-3">
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-xl bg-white/6 p-2",
            collapsed && "justify-center bg-transparent p-0",
          )}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#6172f3] text-[13px] font-semibold ring-2 ring-white/15">
            {initial}
          </span>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold leading-tight">
                  {def.persona.name}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] leading-tight text-white/60">
                  {def.label}
                </p>
              </div>
              <AuthActions part="password" buttonClassName={FOOT_BTN} />
              <button
                type="button"
                onClick={signOutNow}
                aria-label="Sign out"
                title="Sign out"
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-lg transition",
                  FOOT_BTN,
                )}
              >
                <LogOut className="size-4" />
              </button>
            </>
          )}
        </div>
        {collapsed && (
          <div className="mt-2 flex flex-col items-center gap-1">
            <AuthActions part="password" buttonClassName={FOOT_BTN} />
            <button
              type="button"
              onClick={signOutNow}
              aria-label="Sign out"
              title="Sign out"
              className={cn(
                "grid size-8 place-items-center rounded-lg transition",
                FOOT_BTN,
              )}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
