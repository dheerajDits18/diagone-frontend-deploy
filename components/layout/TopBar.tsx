"use client";

import * as React from "react";
import {
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  Plus,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "@/context/Router";
import { ROUTES, routeAllowed } from "@/lib/routes";
import { useTheme } from "@/lib/theme";
import { Tooltip } from "@/components/ui/tooltip";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { SessionTimer } from "./SessionTimer";
import { AuthActions } from "./AuthActions";
import { CommandSearch } from "./CommandSearch";

/** A square control on the indigo bar (Clinova .btn-icon on a brand top bar). */
const BAR_BTN =
  "relative grid size-10 shrink-0 place-items-center rounded-ctl border border-topbar-line bg-topbar-ctl text-white outline-none transition hover:bg-topbar-ctl-hover focus-visible:ring-[0.2rem] focus-visible:ring-white/30 [&_svg]:size-[18px]";

/** The signed-in company's name, from the session (U2). A Super Admin works on the platform itself. */
function CompanyName() {
  const { apiAuthenticated, company, isSuperAdmin } = useAuth();
  if (!apiAuthenticated) return null;
  const name = company?.name ?? (isSuperAdmin ? "Diagone platform" : null);
  if (!name) return null;
  return (
    <span
      className="hidden h-10 min-w-0 items-center gap-2 rounded-ctl border border-topbar-line bg-topbar-ctl px-3 text-[13px] font-semibold text-white lg:flex"
      title={name}
    >
      {isSuperAdmin && !company ? (
        <ShieldCheck
          className="size-4 shrink-0 text-topbar-muted"
          aria-hidden
        />
      ) : (
        <Building2 className="size-4 shrink-0 text-topbar-muted" aria-hidden />
      )}
      <span className="max-w-[18vw] truncate">{name}</span>
    </span>
  );
}

function ThemeButton() {
  const { theme, toggle } = useTheme();
  const label =
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Tooltip content={label}>
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        className={BAR_BTN}
      >
        {theme === "dark" ? <Sun /> : <Moon />}
      </button>
    </Tooltip>
  );
}

/** The signed-in person, with a menu to sign out (Clinova .top-user). */
function UserMenu() {
  const { def, company, signOutNow } = useAuth();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-11 shrink-0 items-center gap-2.5 rounded-[14px] border border-topbar-line bg-topbar-ctl p-1 pr-2.5 text-left text-white outline-none transition hover:bg-topbar-ctl-hover focus-visible:ring-[0.2rem] focus-visible:ring-white/30 data-[state=open]:bg-topbar-ctl-hover"
          aria-label={`Account: ${def.persona.name}`}
        >
          <Avatar
            name={def.persona.name}
            className="size-[34px] bg-white text-[12px] text-topbar"
          />
          <span className="hidden whitespace-nowrap sm:block">
            <b className="block text-[13px] font-semibold leading-tight">
              {def.persona.name}
            </b>
            <span className="text-[11px] text-topbar-muted">{def.label}</span>
          </span>
          <ChevronDown className="size-4 text-topbar-muted" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="flex items-center gap-3 px-2.5 py-2">
          <Avatar name={def.persona.name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {def.persona.name}
            </p>
            <p className="truncate text-xs text-subtle">{def.label}</p>
          </div>
        </div>
        {company?.name && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Company</DropdownMenuLabel>
            <p className="truncate px-2.5 pb-1.5 text-[13px] text-muted">
              {company.name}
            </p>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOutNow} className="text-danger-text">
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TopBar({
  onMenu,
  onToggleRail,
  className,
}: {
  /** Opens the menu drawer on small screens. */
  onMenu: () => void;
  /** Collapses or expands the menu on wide screens. */
  onToggleRail: () => void;
  className?: string;
}) {
  const { apiAuthenticated, def, features } = useAuth();
  const { navigate } = useRouter();
  const newOrder = ROUTES.find((r) => r.id === "new-order");
  const canOrder = Boolean(
    apiAuthenticated && newOrder && routeAllowed(newOrder, def, features),
  );

  return (
    <div
      className={cn(
        "sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-topbar-line bg-topbar px-4 text-white md:px-7",
        className,
      )}
    >
      <button
        type="button"
        className={cn(BAR_BTN, "md:hidden")}
        onClick={onMenu}
        aria-label="Open menu"
      >
        <Menu />
      </button>
      <Tooltip content="Collapse or expand the menu">
        <button
          type="button"
          className={cn(BAR_BTN, "hidden md:grid")}
          onClick={onToggleRail}
          aria-label="Collapse or expand the menu"
        >
          <PanelLeft />
        </button>
      </Tooltip>
      {apiAuthenticated && <CommandSearch />}

      <div className="ml-auto flex items-center gap-[0.45rem]">
        <CompanyName />
        {canOrder && (
          <button
            type="button"
            onClick={() => navigate("new-order")}
            className="hidden h-10 items-center gap-[0.45rem] whitespace-nowrap rounded-ctl bg-white px-4 text-sm font-semibold text-topbar outline-none transition hover:bg-white/90 focus-visible:ring-[0.2rem] focus-visible:ring-white/40 sm:inline-flex [&_svg]:size-4"
          >
            <Plus aria-hidden /> New order
          </button>
        )}
        <ThemeButton />
        <SessionTimer />
        <AuthActions part="header" buttonClassName={BAR_BTN} />
        {apiAuthenticated && <UserMenu />}
      </div>
    </div>
  );
}
