"use client";

import * as React from "react";
import { Menu, Bell, ListTodo, Building2, Stethoscope, Activity, Headset, ShieldCheck, UserCog } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { Tooltip } from "@/components/ui/tooltip";
import { viewOf, type ViewKey } from "@/lib/rbac";
import type { RoleDefinition } from "@/types/rbac";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SessionTimer } from "./SessionTimer";
import { AuthActions } from "./AuthActions";

const VIEW_ICON: Record<ViewKey, typeof Building2> = { clinic: Building2, doctor: Stethoscope, technician: Activity, operations: Headset, platform: ShieldCheck };

function RoleIcon({ role, className }: { role: RoleDefinition; className?: string }) {
  if (role.isSuperAdmin) return <ShieldCheck className={className} aria-hidden />;
  if (!role.builtIn) return <UserCog className={className} aria-hidden />;
  const Icon = VIEW_ICON[viewOf(role)];
  return <Icon className={className} aria-hidden />;
}

function AuthenticatedRole() {
  const { def } = useAuth();
  return (
    <span className="flex h-7 items-center gap-2 rounded-md border border-hairline bg-surface px-2 text-[12px]" aria-label="Authenticated role">
      <RoleIcon role={def} className="size-3.5 text-primary" />
      <span className="hidden text-subtle sm:inline">Signed in as</span>
      <span className="font-semibold text-ink">{def.label}</span>
    </span>
  );
}

/** The signed-in company's name, from the session (U2). A Super Admin works on the platform itself. */
function CompanyName() {
  const { apiAuthenticated, company, isSuperAdmin } = useAuth();
  if (!apiAuthenticated) return null;
  const name = company?.name ?? (isSuperAdmin ? "Diagone platform" : null);
  return name ? <span className="max-w-[40vw] truncate text-[12.5px] font-semibold text-ink" title={name}>{name}</span> : null;
}

function PanelBtn({ label, count, onClick, children }: { label: string; count: number; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip content={label}>
      <button type="button" onClick={onClick} aria-label={label} className="relative grid size-7 place-items-center rounded-md text-subtle outline-none transition hover:bg-slate-100 hover:text-ink focus-visible:ring-2 focus-visible:ring-primary/40">
        {children}
        {count > 0 && <span className="num absolute -right-0.5 -top-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">{count}</span>}
      </button>
    </Tooltip>
  );
}

export function TopBar({ onMenu, onOpenPanel, className }: { onMenu: () => void; onOpenPanel: (p: "tasks" | "notifications") => void; className?: string }) {
  const { apiAuthenticated, role } = useAuth();
  const data = useData();
  const openTasks = data.tasks.filter((t) => t.audience.includes(role) && !t.done).length;
  const unreadNotes = data.notifications.filter((n) => n.audience.includes(role) && !n.read).length;
  return (
    <div className={cn("sticky top-0 z-30 flex h-10 items-center gap-2 border-b border-hairline bg-surface/95 px-3 backdrop-blur md:px-5", className)}>
      <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu />
      </Button>
      <CompanyName />
      <div className="ml-auto flex items-center gap-2">
        <SessionTimer />
        <AuthActions part="header" />
        {apiAuthenticated && role !== "platform" && (
          <>
            <PanelBtn label="Tasks" count={openTasks} onClick={() => onOpenPanel("tasks")}><ListTodo className="size-4" /></PanelBtn>
            <PanelBtn label="Notifications" count={unreadNotes} onClick={() => onOpenPanel("notifications")}><Bell className="size-4" /></PanelBtn>
          </>
        )}
        {apiAuthenticated && <AuthenticatedRole />}
      </div>
    </div>
  );
}