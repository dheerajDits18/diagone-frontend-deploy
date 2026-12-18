"use client";

import * as React from "react";
import { Bell, ListTodo, LogOut, Mail, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { useRouter, navigateTo, RouteLink } from "@/context/Router";
import { ROUTES, routeAllowed, type NavGroup } from "@/lib/routes";
import { scopeOrders } from "@/lib/selectors";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/tooltip";
import { NAV_ICONS } from "./icons";
import { Logo } from "./Logo";

const GROUPS: NavGroup[] = ["main", "admin", "support"];

function IconBtn({ label, count, onClick, children }: { label: string; count?: number; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip content={label}>
      <button type="button" onClick={onClick} aria-label={label} className="relative grid size-7 place-items-center rounded text-white/80 transition hover:bg-white/10 hover:text-white">
        {children}
        {!!count && (
          <span className="num absolute -right-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-sm bg-accent px-0.5 text-[9px] font-bold text-white">{count}</span>
        )}
      </button>
    </Tooltip>
  );
}

export function Sidebar({
  collapsed,
  onToggle,
  onOpenPanel,
  mobile,
}: {
  mobile?: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onOpenPanel: (p: "tasks" | "notifications") => void;
}) {
  const { role, def, signOutNow } = useAuth();
  const data = useData();
  const { match } = useRouter();
  const active = match.def?.nav ? match.def.id : match.def?.navParent;

  const unreadNotes = data.notifications.filter((n) => n.audience.includes(role) && !n.read).length;
  const openTasks = data.tasks.filter((t) => t.audience.includes(role) && !t.done).length;
  const unreadMsgs = data.threads.filter((t) => t.audience.includes(role) && t.unread).length;
  const faxCount = data.intake.filter((i) => i.status === "new" || i.status === "in_review").length;
  const orderBadge = role === "doctor" ? scopeOrders(data.orders, role, def).filter((o) => o.status === "pending_result" || o.status === "report_in_progress").length : 0;

  const badge = (b?: string) => (b === "fax" ? faxCount : b === "messages" ? unreadMsgs : b === "orders" ? orderBadge : 0);


  return (
    <aside className={cn("shrink-0 flex-col bg-navy text-white transition-[width]", mobile ? "flex h-full w-full" : "sticky top-0 hidden h-screen md:flex", !mobile && (collapsed ? "w-[56px]" : "w-[200px]"))}>
      <div className={cn("flex items-center gap-2 px-3 pb-3 pt-3", collapsed ? "flex-col" : "justify-between")}>
        <RouteLink to={`${def.home}`} aria-label="Diagone home" className="shrink-0">
          <Logo collapsed={collapsed} />
        </RouteLink>
        <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
          <IconBtn label="Messages" count={unreadMsgs} onClick={() => (navigateTo("message"))}>
            <Mail className="size-[15px]" />
          </IconBtn>
          <IconBtn label="Tasks" count={openTasks} onClick={() => onOpenPanel("tasks")}>
            <ListTodo className="size-[15px]" />
          </IconBtn>
          <IconBtn label="Notifications" count={unreadNotes} onClick={() => onOpenPanel("notifications")}>
            <Bell className="size-[15px]" />
          </IconBtn>
          <IconBtn label={collapsed ? "Expand menu" : "Collapse menu"} onClick={onToggle}>
            {collapsed ? <PanelLeftOpen className="size-[15px]" /> : <PanelLeftClose className="size-[15px]" />}
          </IconBtn>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="Main">
        {GROUPS.map((g, gi) => {
          const items = ROUTES.filter((r) => r.nav?.group === g && routeAllowed(r, def));
          if (!items.length) return null;
          return (
            <div key={g} className={cn(gi > 0 && "mt-2 border-t border-white/10 pt-2")}>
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
                      "flex h-8 items-center gap-2.5 rounded px-2.5 text-[12.5px] transition",
                      isActive ? "bg-navy-active font-semibold text-white" : "text-white/75 hover:bg-white/8 hover:text-white",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {Icon && <Icon className="size-[15px] shrink-0" aria-hidden />}
                    {!collapsed && <span className="flex-1 truncate">{r.nav!.label}</span>}
                    {!collapsed && count > 0 && <span className="num rounded-sm bg-white/15 px-1.5 text-[10px] font-semibold">{count}</span>}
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
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-3 py-3">
        <div className={cn("flex items-center gap-2", collapsed && "justify-center")}>
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#6172f3] text-[11px] font-semibold">{def.persona.name.replace("Dr. ", "")[0]}</span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold leading-tight">{def.persona.name}</p>
              <p className="truncate text-[11px] leading-tight text-white/60">{def.label}</p>
            </div>
          )}
        </div>
        <button type="button" onClick={signOutNow} className={cn("mt-3 flex items-center gap-2 text-[12px] text-white/70 hover:text-white", collapsed && "mx-auto")}>
          <LogOut className="size-3.5" /> {!collapsed && "Sign Out"}
        </button>
      </div>
    </aside>
  );
}
