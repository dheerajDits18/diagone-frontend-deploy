/**
 * Mock relational dataset. Ids link records exactly as the database would:
 * orders -> patients, practices, practice locations, referring providers,
 * Diagone locations, technicians, intake items and invoices.
 */
import { diagoneLocations } from "./locations";
import { practices, referringProviders } from "./practices";
import { patients } from "./patients";
import { technicians, technicianLeave } from "./staff";
import { testCatalog, medicalHistorySet, icd10Library, declineReasons } from "./tests";
import { seedOrders } from "./orders";
import { seedIntake } from "./intake";
import { seedInvoices } from "./billing";
import { seedAudit, seedNotifications, seedTasks } from "./activity";
import { seedUsers, seedGroups, seedRoleMatrix } from "./users";
import { BUILT_IN_PERMISSION_DEFS, seedRoles } from "@/lib/rbac";
import { seedCourses, seedThreads, seedSlotConfigs } from "./content";
import { generateBackgroundBookings } from "@/lib/scheduling";
import { businessDaysBetween } from "@/lib/dates";

export { diagoneLocations, practices, referringProviders, technicians, technicianLeave, testCatalog, medicalHistorySet, icd10Library, declineReasons };

/** Other clinics' bookings that already occupy technician sessions. */
export const backgroundBookings = generateBackgroundBookings(
  // Jordan's day stays readable: background load excludes him so his worklist shows only the demo patients.
  technicians.filter((t) => t.id !== "t_jordan"),
  businessDaysBetween("2026-11-30", "2027-02-26"),
);

export function createSeedState() {
  return {
    practices: structuredClone(practices),
    providers: structuredClone(referringProviders),
    roles: seedRoles(),
    permissions: structuredClone(BUILT_IN_PERMISSION_DEFS),
    users: structuredClone(seedUsers),
    groups: structuredClone(seedGroups),
    roleMatrix: structuredClone(seedRoleMatrix),
    courses: structuredClone(seedCourses),
    threads: structuredClone(seedThreads),
    slotConfigs: structuredClone(seedSlotConfigs),
    customIcd: [] as { code: string; description: string }[],
    patients: structuredClone(patients),
    orders: structuredClone(seedOrders),
    intake: structuredClone(seedIntake),
    invoices: structuredClone(seedInvoices),
    audit: structuredClone(seedAudit),
    notifications: structuredClone(seedNotifications),
    tasks: structuredClone(seedTasks),
  };
}

export type SeedState = ReturnType<typeof createSeedState>;
