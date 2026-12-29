import type { Permission, RoleDefinition, RoleKey } from "@/types/rbac";
import type { PlatformFeature, PlatformFeatures } from "@/types/domain";
import { can, canAny, viewOf, type ViewKey } from "@/lib/rbac";

/**
 * Central route registry. Every view declares which portal experiences show it
 * and which permission it needs. Roles are dynamic, so access is decided from the
 * signed-in role's permissions (Super Admin passes every check); the
 * RouteOutlet guard and the sidebar both read from here, so navigation and
 * access control can never drift apart.
 *
 * Routes use readable pathname segments, such as /orders. An order route carries the order's UUID
 * (/order-<uuid>); screens show its order number.
 */
export type NavGroup = "main" | "admin";

export interface RouteDef {
  id: string;
  /** Prefix routes take a parameter: "order-" + order id. */
  prefix?: boolean;
  title: string;
  /** Portal experiences that have this screen. */
  roles: ViewKey[];
  permission?: Permission;
  /** Only these roles, by key, within the portal experiences above. The Super Admin's view is not limited. */
  roleKeys?: RoleKey[];
  /** Any one of these is enough. */
  anyPermission?: Permission[];
  /** Unfinished: hidden from everyone until a Super Admin switches it on (SA14). */
  feature?: PlatformFeature;
  /** Full-screen flows hide the navigation rail. */
  fullscreen?: boolean;
  /** Which nav item stays highlighted for detail pages. */
  navParent?: string;
  nav?: {
    label: string;
    icon: string;
    group: NavGroup;
    badge?: "orders";
  };
}

const ALL: ViewKey[] = ["clinic", "doctor", "technician", "operations"];
/** The Super Admin's platform view. It has no order, schedule or practice screens (D2). */
const PLATFORM: ViewKey[] = ["platform"];
const ORDER_VIEW: Permission[] = [
  "order:view_own_practice",
  "order:view_all",
  "order:view_assigned",
];

export const ROUTES: RouteDef[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    // Real figures exist for the company owner and the Super Admin only. Other roles open Orders (OP8).
    roles: ["operations", ...PLATFORM],
    roleKeys: ["company_owner"],
    nav: { label: "Dashboard", icon: "LayoutDashboard", group: "main" },
  },
  {
    id: "schedule",
    title: "Schedule",
    roles: ["clinic", "technician", "operations"],
    permission: "schedule:view",
    nav: { label: "Schedule", icon: "CalendarDays", group: "main" },
  },
  {
    id: "orders",
    title: "Orders",
    roles: ALL,
    anyPermission: ORDER_VIEW,
    nav: {
      label: "Orders",
      icon: "ClipboardList",
      group: "main",
      badge: "orders",
    },
  },
  {
    id: "order-",
    prefix: true,
    title: "Order",
    roles: ALL,
    anyPermission: ORDER_VIEW,
    navParent: "orders",
  },
  {
    id: "new-order",
    title: "Create patient order",
    roles: ["clinic", "doctor", "operations"],
    permission: "order:create",
    fullscreen: true,
    navParent: "orders",
  },
  {
    id: "new-order-",
    prefix: true,
    title: "Create patient order",
    roles: ["clinic", "doctor", "operations"],
    permission: "order:create",
    fullscreen: true,
    navParent: "orders",
  },
  {
    id: "test-",
    prefix: true,
    title: "Test result",
    // Operations too: a custom role with wider scope may hold "Perform testing", as in the API.
    roles: ["technician", "operations"],
    permission: "testing:perform",
    navParent: "orders",
  },
  {
    id: "diagnosis-",
    prefix: true,
    title: "Test result",
    // The referring doctor, or the lab's specialist where the lab signs (L2). The API decides which.
    roles: ["doctor", "operations"],
    anyPermission: ["report:diagnose", "report:sign_lab"],
    navParent: "orders",
  },
  {
    id: "fax",
    title: "Faxes",
    roles: ["operations"],
    permission: "intake:manage",
    feature: "fax",
    nav: { label: "Fax", icon: "Printer", group: "main" },
  },
  {
    id: "fax-order-",
    prefix: true,
    title: "Create patient order",
    roles: ["operations"],
    permission: "intake:manage",
    feature: "fax",
    fullscreen: true,
    navParent: "fax",
  },
  {
    id: "invoice",
    title: "Invoice",
    roles: ["operations"],
    permission: "billing:manage",
    feature: "invoice",
    nav: { label: "Invoice", icon: "CircleDollarSign", group: "main" },
  },

  {
    id: "companies",
    title: "Companies",
    roles: PLATFORM,
    nav: { label: "Companies", icon: "Building2", group: "admin" },
  },
  {
    id: "companies-",
    prefix: true,
    title: "Companies",
    roles: PLATFORM,
    navParent: "companies",
  },
  {
    id: "company-",
    prefix: true,
    title: "Company",
    roles: PLATFORM,
    navParent: "companies",
  },

  {
    id: "practices",
    title: "Practices",
    roles: ["operations"],
    permission: "practice:admin",
    nav: { label: "Practices", icon: "Building2", group: "admin" },
  },
  {
    id: "practice-",
    prefix: true,
    title: "Practice",
    roles: ["operations"],
    permission: "practice:admin",
    navParent: "practices",
  },
  {
    id: "office",
    title: "Office",
    roles: ["clinic"],
    permission: "practice:manage",
    nav: { label: "Office", icon: "Hospital", group: "admin" },
  },
  {
    id: "onboarding",
    title: "Onboarding process",
    roles: ["clinic"],
    permission: "practice:manage",
    fullscreen: true,
    navParent: "office",
  },
  {
    id: "users",
    title: "Users",
    roles: ["operations"],
    permission: "user:manage",
    nav: { label: "Users", icon: "Users", group: "admin" },
  },
  {
    id: "tests",
    title: "Tests",
    roles: ["operations"],
    permission: "test:manage",
    nav: { label: "Tests", icon: "FlaskConical", group: "admin" },
  },
  {
    id: "tests-history",
    title: "Medical history questions",
    roles: ["operations"],
    permission: "test:manage",
    navParent: "tests",
  },
  {
    id: "tests-",
    prefix: true,
    title: "Test",
    roles: ["operations"],
    permission: "test:manage",
    navParent: "tests",
  },
  {
    id: "company-profile",
    title: "Company profile",
    roles: ["operations"],
    permission: "company:profile",
    nav: { label: "Company profile", icon: "Building", group: "admin" },
  },
  {
    id: "roles",
    title: "Roles & permissions",
    roles: ["operations"],
    permission: "role:manage",
    nav: { label: "Roles & permissions", icon: "ShieldCheck", group: "admin" },
  },
  {
    id: "role-",
    prefix: true,
    title: "Role",
    roles: ["operations"],
    permission: "role:manage",
    navParent: "roles",
  },
  {
    id: "user-",
    prefix: true,
    title: "User",
    roles: ["operations"],
    permission: "user:manage",
    navParent: "users",
  },
];

export interface RouteMatch {
  def: RouteDef | null;
  path: string;
  param?: string;
}

export function matchRoute(path: string): RouteMatch {
  const clean = path.replace(/^\/+|\/+$/g, "");
  const exact = ROUTES.find((r) => !r.prefix && r.id === clean);
  if (exact) return { def: exact, path: clean };
  const pref = ROUTES.filter((r) => r.prefix && clean.startsWith(r.id)).sort(
    (a, b) => b.id.length - a.id.length,
  )[0];
  if (pref)
    return { def: pref, path: clean, param: clean.slice(pref.id.length) };
  return { def: null, path: clean };
}

export const NO_FEATURES: PlatformFeatures = { fax: false, invoice: false };

/** An unfinished screen that is switched off. Nobody opens it, whatever their role (SA14). */
export const switchedOff = (
  def: RouteDef,
  features: PlatformFeatures,
): boolean => !!def.feature && !features[def.feature];

/** A route opens when it is not switched off, the role's portal experience has the screen and the role holds its permission. */
export function routeAllowed(
  def: RouteDef,
  role: RoleDefinition,
  features: PlatformFeatures,
): boolean {
  if (switchedOff(def, features)) return false;
  const view = viewOf(role);
  if (!def.roles.includes(view)) return false;
  if (def.roleKeys && view !== "platform" && !def.roleKeys.includes(role.key))
    return false;
  if (def.permission && !can(role, def.permission)) return false;
  if (def.anyPermission && !canAny(role, def.anyPermission)) return false;
  return true;
}

/**
 * The screen a role starts on (OP8). The API's own choice when the role can open it, then Orders, then
 * the first menu item it can open. Null when it can open none, so nothing sends it round in a loop.
 */
export function homeOf(
  role: RoleDefinition,
  features: PlatformFeatures,
): string | null {
  const opens = (path: string) => {
    const { def } = matchRoute(path);
    return !!def && routeAllowed(def, role, features);
  };
  if (opens(role.home)) return role.home;
  if (opens("orders")) return "orders";
  return (
    ROUTES.find((r) => r.nav && routeAllowed(r, role, features))?.id ?? null
  );
}
