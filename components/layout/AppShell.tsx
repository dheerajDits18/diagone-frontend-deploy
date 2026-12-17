"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Toaster, toast } from "sonner";
import { DataProvider } from "@/context/DataStore";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { RouterProvider, useRouter } from "@/context/Router";
import { TooltipProvider } from "@/components/ui/tooltip";
import { matchRoute, routeAllowed } from "@/lib/routes";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { RouteOutlet } from "./RouteOutlet";
import { SignInScreen } from "./SessionTimer";
import { TasksPanel, NotificationsPanel } from "./Panels";
import { DemoGuide } from "./DemoGuide";

/** Enforces route guards whenever the role changes or the hash is empty. */
function RoleGuard() {
  const { roleKey, def } = useAuth();
  const { navigate } = useRouter();
  const prevRole = React.useRef(roleKey);

  React.useEffect(() => {
    const current = matchRoute(window.location.hash);
    if (!window.location.hash || window.location.hash === "#") {
      navigate(def.home);
    } else if (prevRole.current !== roleKey) {
      if (current.def && !routeAllowed(current.def, def)) {
        toast.info(`Redirected to the ${def.shortLabel.toLowerCase()} dashboard`, {
          description: `${def.label} cannot open ${current.def.title.toLowerCase()}.`,
        });
        navigate(def.home);
      } else {
        toast.success(`Now signed in as ${def.persona.name}`, { description: def.label });
      }
    }
    prevRole.current = roleKey;
  }, [roleKey, def, navigate]);
  return null;
}

function Frame() {
  const [collapsed, setCollapsed] = React.useState(false);
  const [panel, setPanel] = React.useState<"tasks" | "notifications" | null>(null);
  const [guide, setGuide] = React.useState(false);
  const { match } = useRouter();
  const { def: roleDef } = useAuth();
  const [mobileOpenOn, setMobileOpenOn] = React.useState<string | null>(null);
  const mobileOpen = mobileOpenOn === match.hash;
  const fullscreen = Boolean(match.def?.fullscreen && routeAllowed(match.def, roleDef));

  return (
    <div className="flex min-h-screen bg-canvas">
      {!fullscreen && <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} onOpenPanel={setPanel} />}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={(o) => setMobileOpenOn(o ? match.hash : null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-900/40 md:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 w-[240px] outline-none md:hidden">
            <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Main navigation</DialogPrimitive.Description>
            <Sidebar mobile collapsed={false} onToggle={() => setMobileOpenOn(null)} onOpenPanel={(p) => { setMobileOpenOn(null); setPanel(p); }} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <div className="flex min-w-0 flex-1 flex-col">
        {!fullscreen && <TopBar onMenu={() => setMobileOpenOn(match.hash)} onGuide={() => setGuide(true)} />}
        <main className="w-full flex-1">
          <RouteOutlet />
        </main>
      </div>
      <TasksPanel open={panel === "tasks"} onOpenChange={(o) => setPanel(o ? "tasks" : null)} />
      <NotificationsPanel open={panel === "notifications"} onOpenChange={(o) => setPanel(o ? "notifications" : null)} />
      <DemoGuide open={guide} onOpenChange={setGuide} />
      <RoleGuard />
      <SignInScreen />
      <Toaster position="bottom-right" richColors closeButton toastOptions={{ className: "font-sans" }} />
    </div>
  );
}

export function AppShell() {
  // Client-only shell: state lives in the browser (localStorage), so skip SSR markup.
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!mounted)
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted" aria-busy="true">
        Loading Diagone…
      </div>
    );
  return (
    <DataProvider>
      <AuthProvider>
        <RouterProvider>
          <TooltipProvider>
            <Frame />
          </TooltipProvider>
        </RouterProvider>
      </AuthProvider>
    </DataProvider>
  );
}
