import type { DeadlineRules, ISODate } from "@/types/domain";

/** The same two sums as the API, for the preview before saving. The API's values are the ones used. */
export const decisionDays = (r: DeadlineRules) => r.releaseDays + 1;
export const bookingNoticeDays = (r: DeadlineRules) =>
  r.verifyDays + decisionDays(r);

export const businessDays = (n: number) =>
  `${n} business day${n === 1 ? "" : "s"}`;

const ZONES: Record<string, string> = {
  "America/New_York": "Eastern Time",
  "America/Chicago": "Central Time",
  "America/Denver": "Mountain Time",
  "America/Phoenix": "Arizona Time",
  "America/Los_Angeles": "Pacific Time",
  "America/Anchorage": "Alaska Time",
  "Pacific/Honolulu": "Hawaii Time",
  "America/Puerto_Rico": "Atlantic Time (Puerto Rico)",
};
export const zoneLabel = (zone: string) => ZONES[zone] ?? zone;
/** The history names zones by their technical name. */
export const withZoneLabels = (text: string) =>
  Object.entries(ZONES).reduce((t, [z, label]) => t.replaceAll(z, label), text);

/** The date it is now in a time zone. */
export function todayIn(timeZone: string): ISODate {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

/** Today for a screen of several locations: their date when they share one time zone, else the viewer's. */
export function todayAt(locations: { timeZone: string }[]): ISODate {
  const zones = [...new Set(locations.map((l) => l.timeZone))];
  return todayIn(
    zones.length === 1
      ? zones[0]
      : Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
}
