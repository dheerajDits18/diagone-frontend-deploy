import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { matchRoute } from "@/lib/routes";

/** Paths the shell opens itself that are not in the route table. */
const SHELL_PATHS = new Set(["", "login", "reset-password"]);

export default async function PortalLayout({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  const joined = (path ?? []).map(decodeURIComponent).join("/");
  // The shell renders every screen itself, so a path that matches no screen is a real 404 (status and page).
  if (!SHELL_PATHS.has(joined) && !matchRoute(joined).def) notFound();
  return <AppShell />;
}
