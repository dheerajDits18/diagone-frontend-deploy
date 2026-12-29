import {
  kindMayHold,
  PERMISSION_APPLIES_TO,
  type BuiltInRoleKey,
  type KnownPermission,
  type Permission,
  type PermissionDefinition,
  type RoleDefinition,
  type RoleKey,
  type RoleScope,
} from "@/types/rbac";

/**
 * Built-in roles and permissions: sample values for the screens that still run on sample data.
 * The API is the source: its permission catalog is fixed in code, and its built-in roles are shared
 * by every company (a company clones one to change it).
 */

/**
 * The screen set a role sees. Custom roles reuse one of the four portal experiences.
 * `platform` is the Super Admin's own view: companies and role templates, never patients or orders (D2).
 */
export type ViewKey =
  "clinic" | "doctor" | "technician" | "operations" | "platform";

export const VIEW_LABEL: Record<ViewKey, string> = {
  platform: "Diagone platform",
  operations: "Diagone back office",
  clinic: "Practice staff portal",
  doctor: "Referring doctor portal",
  technician: "Technician portal",
};

const P = (
  key: KnownPermission,
  module: string,
  label: string,
  description: string,
): PermissionDefinition => ({
  key,
  module,
  label,
  description,
  appliesTo: PERMISSION_APPLIES_TO[key] ?? "company",
});

/** Same catalog the API seeds (`permission` table). */
export const BUILT_IN_PERMISSION_DEFS: PermissionDefinition[] = [
  P(
    "order:create",
    "Orders",
    "Create orders",
    "Create and submit patient orders.",
  ),
  P(
    "order:view_own_practice",
    "Orders",
    "View practice orders",
    "See orders for the user's own practice.",
  ),
  P(
    "order:view_all",
    "Orders",
    "View all orders",
    "See orders for every practice.",
  ),
  P(
    "order:view_assigned",
    "Orders",
    "View assigned orders",
    "See orders booked with the user's technician profile.",
  ),
  P(
    "order:cancel",
    "Orders",
    "Cancel orders",
    "Cancel or reject an order with a reason.",
  ),
  P(
    "booking:confirm",
    "Booking",
    "Confirm bookings",
    "Confirm held windows, assign technicians and move windows.",
  ),
  P(
    "booking:direct_book",
    "Booking",
    "Book directly",
    "Book fax/email/EMR orders without a hold and manage open slots.",
  ),
  P(
    "insurance:view",
    "Insurance",
    "View insurance",
    "See per-test insurance results.",
  ),
  P(
    "insurance:verify",
    "Insurance",
    "Verify insurance",
    "Record insurance results and self-pay decisions.",
  ),
  P(
    "intake:manage",
    "Intake",
    "Manage intake",
    "Work the fax/email inbox and place orders from referrals.",
  ),
  P(
    "schedule:view",
    "Schedule",
    "View schedule",
    "See technician calendars and open slots.",
  ),
  P(
    "testing:perform",
    "Testing",
    "Perform testing",
    "Run sessions, record answers and signatures, upload results.",
  ),
  P("results:view", "Results", "View results", "See submitted test results."),
  P(
    "report:diagnose",
    "Reports",
    "Diagnose",
    "Write, attest and finalize the doctor's diagnosis.",
  ),
  P(
    "report:sign_lab",
    "Reports",
    "Sign as the lab specialist",
    "Read results and sign test reports at locations where the lab signs, or send results back to the technician.",
  ),
  P(
    "report:view_final",
    "Reports",
    "View final reports",
    "Open finalized reports.",
  ),
  P(
    "report:resend",
    "Reports",
    "Resend reports",
    "Resend a final report by email or fax.",
  ),
  P(
    "billing:manage",
    "Billing",
    "Manage billing",
    "Generate, issue and settle invoices.",
  ),
  P(
    "audit:view",
    "Audit",
    "View audit log",
    "Read the full activity and PHI-access log.",
  ),
  P(
    "phi:reveal",
    "PHI",
    "Reveal identifiers",
    "See full date of birth, MRN and member id.",
  ),
  P(
    "phi:view_contact",
    "PHI",
    "View contact details",
    "See patients' phone, email and address.",
  ),
  P(
    "practice:manage",
    "Practices",
    "Manage own practice",
    "Edit the practice profile, locations, contacts and providers.",
  ),
  P(
    "practice:admin",
    "Practices",
    "Administer practices",
    "Create practices, set pricing, bundles, tests and settings.",
  ),
  P(
    "user:manage",
    "Users",
    "Manage users",
    "Create and edit users, and send their invitations.",
  ),
  P(
    "role:manage",
    "Roles",
    "Manage roles & permissions",
    "Create custom roles, clone built-in ones and choose their permissions.",
  ),
  P(
    "company:profile",
    "Company",
    "Edit company profile",
    "Change the company's logo and contact details shown on its reports.",
  ),
  P(
    "test:manage",
    "Tests",
    "Manage tests",
    "Turn tests on or off, add the company's own, and set their questions, limits, preparation and report wording.",
  ),
  P(
    "company:manage",
    "Platform",
    "Manage companies",
    "Create, rename, suspend and reactivate companies, and invite their owners.",
  ),
  P(
    "catalog:manage",
    "Platform",
    "Manage the shared catalog",
    "Edit the tests, question sets and settings every company uses.",
  ),
  P(
    "user:impersonate",
    "Platform",
    "Act as another user",
    "Sign in as another platform account for 30 minutes. Every action is audited.",
  ),
];

/**
 * Permissions no screen shows. "Act as another user" is hidden for the demo (Fix 3): it asks for an
 * internal user ID that no screen shows. A role that holds it keeps it.
 */
export const HIDDEN_PERMISSIONS: ReadonlySet<string> = new Set([
  "user:impersonate",
]);

/** The permissions a screen may list. */
export function shownPermissions<T extends { key: string }>(defs: T[]): T[] {
  return defs.filter((p) => !HIDDEN_PERMISSIONS.has(p.key));
}

/** A built-in role: shared by every company, and the Super Admin role is the platform kind. */
const R = (
  d: Omit<RoleDefinition, "builtIn" | "isSuperAdmin" | "shared">,
): RoleDefinition => ({
  ...d,
  isSuperAdmin: d.kind === "platform",
  shared: true,
  builtIn: true,
});

export const BUILT_IN_ROLES: Record<BuiltInRoleKey, RoleDefinition> = {
  superadmin: R({
    key: "superadmin",
    label: "Super Admin",
    shortLabel: "Super Admin",
    description:
      "Runs the platform: companies, the shared catalog and the built-in roles. Sees no company's patients or orders.",
    persona: {
      name: "Morgan Hale",
      title: "Platform administrator",
      org: "Diagone HQ",
      scopeId: "dl_austin_s",
    },
    permissions: BUILT_IN_PERMISSION_DEFS.filter((p) =>
      kindMayHold("platform", p.appliesTo),
    ).map((p) => p.key),
    home: "dashboard",
    scope: "all",
    kind: "platform",
  }),
  clinic: R({
    key: "clinic",
    label: "Clinic Admin / Front Desk",
    shortLabel: "Clinic staff",
    description:
      "Creates orders, uploads documents, tracks bookings and receives final reports.",
    persona: {
      name: "Ana Torres",
      title: "Front desk lead",
      org: "Lakeside ENT, Austin",
      scopeId: "pr_lakeside",
    },
    permissions: [
      "order:create",
      "order:view_own_practice",
      "order:cancel",
      "insurance:view",
      "report:view_final",
      "phi:reveal",
      "phi:view_contact",
      "practice:manage",
      "schedule:view",
    ],
    home: "dashboard",
    scope: "practice",
    kind: "practice",
  }),
  doctor: R({
    key: "doctor",
    label: "Referring Doctor",
    shortLabel: "Doctor",
    description:
      "Orders tests, reviews Diagone results and signs the diagnosis.",
    persona: {
      name: "Dr. Maya Patel",
      title: "Otolaryngologist",
      org: "Lakeside ENT, Austin",
      scopeId: "pr_lakeside",
      referringProviderId: "rp_patel",
    },
    permissions: [
      "order:create",
      "order:view_own_practice",
      "results:view",
      "report:diagnose",
      "report:view_final",
      "phi:reveal",
    ],
    home: "dashboard",
    scope: "practice",
    kind: "practice",
  }),
  technician: R({
    key: "technician",
    label: "Diagone Technician",
    shortLabel: "Technician",
    description:
      "Runs assigned sessions, records answers and signatures, uploads results.",
    persona: {
      name: "Jordan Lee",
      title: "Vestibular technician",
      org: "Diagone Austin South",
      scopeId: "dl_austin_s",
      technicianId: "t_jordan",
    },
    permissions: [
      "order:view_assigned",
      "schedule:view",
      "testing:perform",
      "phi:reveal",
    ],
    home: "dashboard",
    scope: "assigned",
    kind: "operator",
  }),
  lab_specialist: R({
    key: "lab_specialist",
    label: "Lab Specialist",
    shortLabel: "Specialist",
    description:
      "Reads test results and signs the test reports at their locations, where the lab signs.",
    persona: {
      name: "Rachel Stein",
      title: "Clinical audiologist",
      org: "Diagone Austin North",
      scopeId: "dl_austin_n",
    },
    permissions: [
      "order:view_assigned",
      "results:view",
      "report:sign_lab",
      "report:view_final",
      "phi:reveal",
    ],
    home: "dashboard",
    scope: "location",
    kind: "operator",
  }),
  operations: R({
    key: "operations",
    label: "Diagone Operations",
    shortLabel: "Operations",
    description:
      "Runs intake, insurance checks, booking, technician assignment, delivery and invoicing.",
    persona: {
      name: "Priya Natarajan",
      title: "Operations lead",
      org: "Diagone Austin South",
      scopeId: "dl_austin_s",
    },
    permissions: [
      "order:view_all",
      "order:cancel",
      "booking:confirm",
      "booking:direct_book",
      "insurance:view",
      "insurance:verify",
      "intake:manage",
      "schedule:view",
      "results:view",
      "report:view_final",
      "report:resend",
      "billing:manage",
      "audit:view",
      "phi:reveal",
      "phi:view_contact",
      "practice:admin",
      "order:create",
      "user:manage",
    ],
    home: "dashboard",
    scope: "all",
    kind: "operator",
  }),
  company_owner: R({
    key: "company_owner",
    label: "Company Owner",
    shortLabel: "Owner",
    description:
      "Runs the company: its users, roles, practices and every order.",
    persona: {
      name: "Casey Morgan",
      title: "Company owner",
      org: "",
      scopeId: "",
    },
    permissions: [],
    home: "dashboard",
    scope: "all",
    kind: "operator",
  }),
};

/** @deprecated kept for older imports: the seeded built-in roles. Read live roles from the data store. */
export const ROLES = BUILT_IN_ROLES;

export const BUILT_IN_ROLE_ORDER: BuiltInRoleKey[] = [
  "superadmin",
  "clinic",
  "doctor",
  "technician",
  "lab_specialist",
  "operations",
];

export function seedRoles(): RoleDefinition[] {
  return BUILT_IN_ROLE_ORDER.map((k) => structuredClone(BUILT_IN_ROLES[k]));
}

/** A role holds exactly its listed permissions. Super Admin too: it has no bypass (U3). */
export function can(def: RoleDefinition, permission: Permission): boolean {
  return def.permissions.includes(permission);
}

export function canAny(
  def: RoleDefinition,
  permissions: Permission[],
): boolean {
  return permissions.some((p) => can(def, p));
}

/**
 * Which portal experience a role gets. Built-in roles map to themselves; Super
 * Admin gets the platform view; custom roles (and the company owner) follow their data scope and permissions.
 */
export function viewOf(def: RoleDefinition): ViewKey {
  if (def.isSuperAdmin) return "platform";
  if (
    def.key === "clinic" ||
    def.key === "doctor" ||
    def.key === "technician" ||
    def.key === "operations"
  )
    return def.key;
  return viewForScope(def.scope, def.permissions);
}

export function viewForScope(
  scope: RoleScope,
  permissions: Permission[],
): Exclude<ViewKey, "platform"> {
  if (scope === "assigned") return "technician";
  if (scope === "practice")
    return permissions.includes("report:diagnose") ? "doctor" : "clinic";
  return "operations";
}

/** Demo persona for a new custom role: borrows the matching built-in persona's scope. */
export function personaForCustomRole(
  label: string,
  scope: RoleScope,
  permissions: Permission[],
): RoleDefinition["persona"] {
  const base = BUILT_IN_ROLES[viewForScope(scope, permissions)].persona;
  return { ...base, name: "Casey Reed", title: label };
}

export const ROLE_KEY_RULE = /^[a-z][a-z0-9_]{1,39}$/;

export const SCOPE_INFO: Record<
  RoleScope,
  { label: string; description: string }
> = {
  practice: {
    label: "Own practice",
    description:
      "Records of the user's own practice (clinic staff, referring doctors).",
  },
  assigned: {
    label: "Assigned sessions",
    description: "Only orders booked with the user's technician profile.",
  },
  location: {
    label: "Diagone locations",
    description: "Orders at the user's Diagone locations.",
  },
  all: {
    label: "Everything",
    description: "Every practice and location (back office).",
  },
};

export type { RoleKey };
