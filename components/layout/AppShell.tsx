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
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { RouteOutlet } from "./RouteOutlet";
import { SignInScreen } from "./SessionTimer";
import { LinkWhileSignedIn } from "./LinkWhileSignedIn";
import { TasksPanel, NotificationsPanel } from "./Panels";

function RoleGuard() {
  const { roleKey, def, locked, apiAuthenticated } = useAuth();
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
      if (match.def && !routeAllowed(match.def, def)) {
        toast.info(
          `Redirected to the ${def.shortLabel.toLowerCase()} dashboard`,
          {
            description: `${def.label} cannot open ${match.def.title.toLowerCase()}.`,
          },
        );
        navigate(def.home);
      } else {
        toast.success(`Now signed in as ${def.persona.name}`, {
          description: def.label,
        });
      }
    }
    previousRole.current = roleKey;
  }, [roleKey, def, locked, apiAuthenticated, match, navigate]);

  return null;
}

function Frame() {
  const [collapsed, setCollapsed] = React.useState(false);
  const [panel, setPanel] = React.useState<"tasks" | "notifications" | null>(
    null,
  );
  const [mobileOpenOn, setMobileOpenOn] = React.useState<string | null>(null);
  const { match } = useRouter();
  const { def: roleDef, authReady, locked, pendingLink } = useAuth();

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
    match.def?.fullscreen && routeAllowed(match.def, roleDef),
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      {!fullscreen && (
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((value) => !value)}
        />
      )}
      <DialogPrimitive.Root
        open={mobileOpen}
        onOpenChange={(open) => setMobileOpenOn(open ? match.path : null)}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-900/40 md:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 w-[272px] max-w-[85vw] outline-none md:hidden">
            <DialogPrimitive.Title className="sr-only">
              Navigation
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Main navigation
            </DialogPrimitive.Description>
            <Sidebar
              mobile
              collapsed={false}
              onToggle={() => setMobileOpenOn(null)}
            />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <div className="flex min-w-0 flex-1 flex-col">
        {!fullscreen && (
          <TopBar
            onMenu={() => setMobileOpenOn(match.path)}
            onOpenPanel={setPanel}
          />
        )}
        <main className="w-full flex-1">
          <RouteOutlet />
        </main>
      </div>
      <TasksPanel
        open={panel === "tasks"}
        onOpenChange={(open) => setPanel(open ? "tasks" : null)}
      />
      <NotificationsPanel
        open={panel === "notifications"}
        onOpenChange={(open) => setPanel(open ? "notifications" : null)}
      />
      <RoleGuard />
    </div>
  );
}

export function AppShell() {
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
      <Toaster
        position="top-center"
        richColors
        closeButton
        toastOptions={{ className: "font-sans" }}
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
