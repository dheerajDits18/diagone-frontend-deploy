"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CornerDownLeft, Search } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "@/context/Router";
import { ROUTES, routeAllowed } from "@/lib/routes";
import { Kbd } from "@/components/ui/kbd";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { NAV_ICONS } from "./icons";

/**
 * The top bar's search, in the Clinova style. It finds the screens the signed-in role can open
 * (from lib/routes.ts, the same list as the menu) and goes to the one picked. It does not search
 * patients or orders: those searches live on their own screens.
 */
export function CommandSearch() {
  const { def, features } = useAuth();
  const { navigate } = useRouter();
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const screens = React.useMemo(
    () =>
      ROUTES.filter((r) => r.nav && routeAllowed(r, def, features)).map(
        (r) => ({
          id: r.id,
          label: r.nav!.label,
          group: r.nav!.group === "main" ? "Workspace" : "Administration",
          icon: NAV_ICONS[r.nav!.icon],
        }),
      ),
    [def, features],
  );
  const groups = ["Workspace", "Administration"]
    .map((group) => ({
      group,
      items: screens.filter((s) => s.group === group),
    }))
    .filter((g) => g.items.length > 0);

  const go = (id: string) => {
    setOpen(false);
    navigate(id);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          className="relative hidden h-[42px] w-full max-w-[420px] min-w-0 flex-1 items-center gap-2.5 rounded-[13px] border border-topbar-line bg-topbar-ctl pl-[0.9rem] pr-2 text-left text-sm text-topbar-muted outline-none transition hover:bg-topbar-ctl-hover focus-visible:border-white focus-visible:ring-[0.2rem] focus-visible:ring-white/25 md:flex"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate">Search screens…</span>
          <Kbd className="border-topbar-line bg-topbar-ctl-hover text-white">
            Ctrl K
          </Kbd>
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#05121a]/55 data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out" />
        <DialogPrimitive.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-[20px] border border-hairline bg-surface shadow-pop outline-none data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out">
          <DialogPrimitive.Title className="sr-only">
            Search screens
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Type to find a screen, then press Enter to open it.
          </DialogPrimitive.Description>
          <Command loop>
            <CommandInput
              autoFocus
              placeholder="Search screens…"
              trailing={<Kbd>Esc</Kbd>}
            />
            <CommandList>
              <CommandEmpty>No screen matches.</CommandEmpty>
              {groups.map(({ group, items }) => (
                <CommandGroup key={group} heading={group}>
                  {items.map((r) => {
                    const Icon = r.icon;
                    return (
                      <CommandItem
                        key={r.id}
                        value={`${r.label} ${r.id}`}
                        onSelect={() => go(r.id)}
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-ctl-sm bg-surface-2 text-subtle group-data-[selected=true]:bg-surface group-data-[selected=true]:text-primary-text">
                          {Icon && <Icon className="size-4" aria-hidden />}
                        </span>
                        <span className="flex-1 font-medium">{r.label}</span>
                        <CornerDownLeft
                          className="size-3.5 opacity-0 group-data-[selected=true]:opacity-100"
                          aria-hidden
                        />
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
