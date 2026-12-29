"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Toaster, toast } from "sonner";
import { DataProvider } from "@/context/DataStore";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CatalogProvider } from "@/context/Catalog";
import { replaceTo, RouterProvider, useRouter } from "@/context/Router";
import { TooltipProvider } from "@/components/ui/tooltip";
import { routeAllowed } from "@/lib/routes";
import { useTheme } from "@/lib/theme";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { RouteOutlet } from "./RouteOutlet";
import { SignInScreen } from "./SessionTimer";
import { LinkWhileSignedIn } from "./LinkWhileSignedIn";

function RoleGuard() {
  const { roleKey, def, features, locked, apiAuthenticated } = useAuth();
  const { match, navigate } = useRouter();
  const previousRole = React.useRef(roleKey);

  React.useEffect(() => {
    if (locked) {
      previousRole.current = roleKey;
      return;
    }
    if (match.path === "login" && apiAuthenticated) {
      replaceTo(def.home);
    } else if (!match.path) {
      navigate(def.home);
    } else if (previousRole.current !== roleKey) {
      if (match.def && !routeAllowed(match.def, def, features)) {
        toast.info("Redirected to your home page", {
          description: `${def.label} cannot open ${match.def.title.toLowerCase()}.`,
        });
        navigate(def.home);
      } else {
        toast.success(`Now signed in as ${def.persona.name}`, {
          description: def.label,
        });
      }
    }
    previousRole.current = roleKey;
  }, [roleKey, def, features, locked, apiAuthenticated, match, navigate]);

  return null;
}

function Frame() {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpenOn, setMobileOpenOn] = React.useState<string | null>(null);
  const { match } = useRouter();
  const { def: roleDef, features, authReady, locked, pendingLink } = useAuth();

  if (!authReady) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted"
        aria-busy="true"
      >
        Loading Diagone…
      </div>
    );
  }

  if (locked) return <SignInScreen />;
  if (pendingLink) return <LinkWhileSignedIn />;

  const mobileOpen = mobileOpenOn === match.path;
  const fullscreen = Boolean(
    match.def?.fullscreen && routeAllowed(match.def, roleDef, features),
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      {!fullscreen && <Sidebar collapsed={collapsed} />}
      <DialogPrimitive.Root
        open={mobileOpen}
        onOpenChange={(open) => setMobileOpenOn(open ? match.path : null)}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#05121a]/55 md:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 w-[272px] max-w-[85vw] outline-none md:hidden">
            <DialogPrimitive.Title className="sr-only">
              Navigation
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Main navigation
            </DialogPrimitive.Description>
            <Sidebar mobile collapsed={false} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <div className="flex min-w-0 flex-1 flex-col">
        {!fullscreen && (
          <TopBar
            onMenu={() => setMobileOpenOn(match.path)}
            onToggleRail={() => setCollapsed((value) => !value)}
          />
        )}
        <main className="w-full flex-1">
          <RouteOutlet />
        </main>
      </div>
      <RoleGuard />
    </div>
  );
}

export function AppShell() {
  const { theme } = useTheme();
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted"
        aria-busy="true"
      >
        Loading Diagone…
      </div>
    );
  }

  return (
    <DataProvider>
      {/* Outside Frame, so toasts also show on the sign-in screen. At the top, clear of Save and the signature boxes. */}
      {/* Toasts sit bottom right on a solid card, with the status shown by the icon and a coloured edge. */}
      <Toaster
        position="bottom-right"
        expand
        closeButton
        theme={theme}
        offset={24}
        gap={10}
        toastOptions={{
          classNames: {
            toast:
              "!w-[360px] !max-w-[calc(100vw-2rem)] !items-start !gap-3 !rounded-ctl !border !border-hairline !border-l-4 !bg-surface !px-4 !py-3.5 !font-sans !text-ink !shadow-pop",
            title: "!text-sm !font-semibold !leading-5 !text-ink",
            description: "!mt-0.5 !text-[13px] !leading-5 !text-muted",
            icon: "!mt-0.5 !size-5 [&_svg]:!size-5",
            closeButton:
              "!left-auto !right-2 !top-2 !size-6 !translate-x-0 !translate-y-0 !border-0 !bg-transparent !text-subtle hover:!bg-surface-2 hover:!text-ink",
            actionButton:
              "!h-8 !rounded-ctl-sm !bg-primary !px-3 !text-[13px] !font-semibold !text-white",
            cancelButton:
              "!h-8 !rounded-ctl-sm !bg-surface-2 !px-3 !text-[13px] !text-ink",
            success: "!border-l-ok [&_[data-icon]]:!text-ok",
            error: "!border-l-danger [&_[data-icon]]:!text-danger",
            warning: "!border-l-warn [&_[data-icon]]:!text-warn",
            info: "!border-l-primary [&_[data-icon]]:!text-primary",
          },
        }}
      />
      <AuthProvider>
        <CatalogProvider>
          <RouterProvider>
            <TooltipProvider>
              <Frame />
            </TooltipProvider>
          </RouterProvider>
        </CatalogProvider>
      </AuthProvider>
    </DataProvider>
  );
}
