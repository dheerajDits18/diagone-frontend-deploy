import type { AppUser } from "@/types/domain";
import type { RoleKey } from "@/types/rbac";

const u = (
  id: string,
  first: string,
  last: string,
  roleKey: RoleKey,
  title: string,
  city: string,
  locationIds: string[],
  status: AppUser["status"] = "active",
  technicianId?: string,
): AppUser => ({
  id,
  firstName: first,
  lastName: last,
  email: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, "") + "@diagone.example",
  phone: `(512) 555-${(1000 + id.length * 97 + first.length * 13).toString().slice(-4)}`,
  officePhone: "(512) 555-0140",
  officeExt: String(100 + first.length * 7),
  // Job role and groups are gone from the API (D3, D5); the types drop them with the contract sync.
  role: "Operator",
  title,
  groupIds: [],
  state: city === "Oklahoma City" ? "OK" : "TX",
  city,
  locationIds,
  primaryLocationId: locationIds[0],
  status,
  technicianId,
  roleKey,
});

export const seedUsers: AppUser[] = [
  u("us_priya", "Priya", "Natarajan", "operations", "Operations lead", "Austin", ["dl_austin_s", "dl_austin_n"]),
  u("us_marcus", "Marcus", "Webb", "operations", "Scheduling coordinator", "Austin", ["dl_austin_s"]),
  u("us_helena", "Helena", "Ruiz", "operations", "Insurance specialist", "Houston", ["dl_houston"]),
  u("us_jordan", "Jordan", "Lee", "technician", "Practice user", "Austin", ["dl_austin_s"], "active", "t_jordan"),
  u("us_sam", "Sam", "Rivera", "technician", "Practice user", "Austin", ["dl_austin_s"], "active", "t_sam"),
  u("us_mei", "Mei", "Chen", "technician", "Lead technician", "Austin", ["dl_austin_s", "dl_austin_n"], "active", "t_mei"),
  u("us_luis", "Luis", "Ortega", "technician", "Practice user", "Austin", ["dl_austin_s"], "active", "t_luis"),
  u("us_grace", "Grace", "Kim", "technician", "Practice user", "Austin", ["dl_austin_s"], "inactive", "t_grace"),
  u("us_nora", "Nora", "Haddad", "technician", "Practice user", "Austin", ["dl_austin_n"], "active", "t_nora"),
  u("us_marco", "Marco", "Silva", "technician", "Practice user", "Houston", ["dl_houston"], "active", "t_marco"),
  u("us_dana", "Dana", "Brooks", "technician", "Practice user", "Houston", ["dl_houston"], "active", "t_dana"),
  u("us_reza", "Reza", "Karimi", "technician", "Practice user", "Dallas", ["dl_dallas"], "active", "t_reza"),
  u("us_tara", "Tara", "Wells", "technician", "Practice user", "Oklahoma City", ["dl_okc"], "active", "t_tara"),
  u("us_patel", "Maya", "Patel", "doctor", "Otolaryngologist", "Austin", ["dl_austin_s"]),
  u("us_okafor", "Daniel", "Okafor", "doctor", "Otolaryngologist", "Austin", ["dl_austin_s"], "inactive"),
];
