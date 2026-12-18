import type { SlotConfig } from "@/types/domain";

/** Open-slot setup per Diagone location. Every config publishes the five 90-minute windows. */
export const seedSlotConfigs: SlotConfig[] = [
  { id: "sc_1", locationId: "dl_austin_s", occurrence: "Weekly", startDate: "2026-09-01", endDate: "2027-06-30", windows: ["w1", "w2", "w3", "w4", "w5"], createdAt: "2026-08-20T10:00:00" },
  { id: "sc_2", locationId: "dl_austin_n", occurrence: "Weekly", startDate: "2026-09-01", endDate: "2027-06-30", windows: ["w1", "w2", "w3", "w4", "w5"], createdAt: "2026-08-20T10:00:00" },
  { id: "sc_3", locationId: "dl_houston", occurrence: "Weekly", startDate: "2026-10-01", endDate: "2027-06-30", windows: ["w1", "w2", "w3", "w4"], createdAt: "2026-09-15T10:00:00" },
  { id: "sc_4", locationId: "dl_dallas", occurrence: "Weekly", startDate: "2026-11-01", endDate: "2027-03-31", windows: ["w1", "w2", "w3"], createdAt: "2026-10-12T10:00:00" },
  { id: "sc_5", locationId: "dl_okc", occurrence: "Weekly", startDate: "2026-11-15", endDate: "2027-03-31", windows: ["w2", "w3", "w4"], createdAt: "2026-11-02T10:00:00" },
];