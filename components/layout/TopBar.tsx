"use client";

import * as React from "react";
import { Menu, Building2, Stethoscope, Activity, Headset, ShieldCheck, UserCog, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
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

export function TopBar({ onMenu, className }: { onMenu: () => void; className?: string }) {
  const { apiAuthenticated, signOutNow } = useAuth();
  return (
    <div className={cn("sticky top-0 z-30 flex h-10 items-center gap-2 border-b border-hairline bg-surface/95 px-3 backdrop-blur md:px-5", className)}>
      <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu />
      </Button>
      <span className="hidden rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary sm:inline">API Auth</span>
      <CompanyName />
      <span className="hidden truncate text-[12px] text-subtle lg:inline">Synthetic operational data</span>
      <div className="ml-auto flex items-center gap-2">
        <SessionTimer />
        <AuthActions />
        {apiAuthenticated && (
          <Button variant="ghost" size="icon-sm" onClick={signOutNow} aria-label="Sign out" title="Sign out">
            <LogOut />
          </Button>
        )}
        {apiAuthenticated && <AuthenticatedRole />}
      </div>
    </div>
  );
}