"use client";

import * as React from "react";
import { Check, ChevronDown, Menu, Building2, Stethoscope, Activity, Headset, Route, ShieldCheck, UserCog, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { viewOf, type ViewKey } from "@/lib/rbac";
import type { RoleDefinition } from "@/types/rbac";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SessionTimer } from "./SessionTimer";
import { AuthActions } from "./AuthActions";

const VIEW_ICON: Record<ViewKey, typeof Building2> = { clinic: Building2, doctor: Stethoscope, technician: Activity, operations: Headset };

function RoleIcon({ role, className }: { role: RoleDefinition; className?: string }) {
  if (role.isSuperAdmin) return <ShieldCheck className={className} aria-hidden />;
  if (!role.builtIn) return <UserCog className={className} aria-hidden />;
  const I = VIEW_ICON[viewOf(role)];
  return <I className={className} aria-hidden />;
}

/** Role switcher: lists every role in the data store, including custom roles a Super Admin created. */
export function RoleSwitcher() {
  const { roleKey, def, setRole, apiAuthenticated } = useAuth();
  const { roles } = useData();
  const builtIn = roles.filter((r) => r.builtIn);
  const custom = roles.filter((r) => !r.builtIn);
  if (apiAuthenticated) {
    return (
      <span className="flex h-7 items-center gap-2 rounded-md border border-hairline bg-surface px-2 text-[12px]" aria-label="Signed-in role">
        <RoleIcon role={def} className="size-3.5 text-primary" />
        <span className="hidden text-subtle sm:inline">Signed in as</span>
        <span className="font-semibold text-ink">{def.label}</span>
      </span>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex h-7 items-center gap-2 rounded-md border border-hairline bg-surface pl-2 pr-1.5 text-left text-[12px] transition hover:bg-slate-50"
        aria-label="Switch role"
      >
        <RoleIcon role={def} className="size-3.5 text-primary" />
        <span className="hidden text-subtle sm:inline">Viewing as</span>
        <span className="font-semibold text-ink">{def.label}</span>
        <ChevronDown className="size-3.5 text-slate-400" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[80vh] w-80 overflow-y-auto">
        <DropdownMenuLabel>Switch role</DropdownMenuLabel>
        {[...builtIn, ...custom].map((r, i) => {
          const k = r.key;
          return (
            <React.Fragment key={k}>
            {i === builtIn.length && <DropdownMenuLabel className="pt-2">Custom roles</DropdownMenuLabel>}
            <DropdownMenuItem onSelect={() => setRole(k)} className="items-start py-2.5">
              <span className="mt-0.5 grid size-7 place-items-center rounded-md bg-primary-soft text-primary">
                <RoleIcon role={r} className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold">{r.label}</span>
                <span className="block text-xs text-subtle">
                  {r.persona.name} · {r.persona.org}
                </span>
                <span className="mt-0.5 block text-xs text-muted">{r.description}</span>
              </span>
              {k === roleKey && <Check className="mt-1 text-primary" />}
            </DropdownMenuItem>
            </React.Fragment>
          );
        })}
        <DropdownMenuSeparator />
        <p className="px-2.5 py-1.5 text-[11px] leading-snug text-subtle">
          Switching role re-applies route guards, navigation, data scope and patient-data masking. Every switch is written to the activity log.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TopBar({ onMenu, onGuide, className }: { onMenu: () => void; onGuide: () => void; className?: string }) {
  const { apiAuthenticated, signOutNow } = useAuth();
  return (
    <div className={cn("sticky top-0 z-30 flex h-10 items-center gap-2 border-b border-hairline bg-surface/95 px-3 backdrop-blur md:px-5", className)}>
      <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu />
      </Button>
      <span className="hidden rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 sm:inline">Demo</span>
      <span className="hidden truncate text-[12px] text-subtle lg:inline">Synthetic patients only. Demo clock: Tue, Dec 15, 2026, 9:30 AM</span>
      <div className="ml-auto flex items-center gap-2">
        {!apiAuthenticated && (
          <Button variant="ghost" size="sm" onClick={onGuide} className="hidden text-primary sm:inline-flex">
            <Route /> Lifecycle guide
          </Button>
        )}
        <SessionTimer />
        <AuthActions />
        {apiAuthenticated && (
          <Button variant="ghost" size="icon-sm" onClick={signOutNow} aria-label="Sign out" title="Sign out">
            <LogOut />
          </Button>
        )}
        <RoleSwitcher />
      </div>
    </div>
  );
}
