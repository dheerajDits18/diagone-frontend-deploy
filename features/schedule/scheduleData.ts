import type {
  CalendarSession,
  CapacityDay,
  CapacityWindow,
  ISODate,
} from "@/types/domain";
import { addDays } from "@/lib/dates";

export interface LocationDay {
  locationId: string;
  windows: CapacityWindow[];
  sessions: CalendarSession[];
}

export interface DaySummary {
  date: ISODate;
  /** The day was closed after visits were booked. Only locations with visits are listed. */
  closed: boolean;
  locations: LocationDay[];
  open: number;
  booked: number;
  total: number;
  appointments: number;
  issues: number;
}

/** Sessions that still need the operations team: not yet verified, not yet called, or a no-show. */
export function needsAttention(s: CalendarSession): boolean {
  return (
    s.orderStatus === "new" ||
    (s.orderStatus === "insurance_verified" && !s.patientCallConfirmed) ||
    s.orderStatus === "no_show"
  );
}

/**
 * One day of the operations schedule, from the API's capacity and calendar. Nothing here works out
 * slots: capacity, booked and free come from the API. A day the API does not list is closed; a closed
 * day that still has visits is listed with `closed`.
 */
export function summarizeDay(
  date: ISODate,
  capacity: CapacityDay | undefined,
  sessions: CalendarSession[],
  locationIds: Set<string>,
): DaySummary {
  const locations: LocationDay[] = (capacity?.locations ?? [])
    .filter(
      (l) =>
        locationIds.has(l.locationId) &&
        (!capacity?.closed || l.windows.some((w) => w.booked > 0)),
    )
    .map((l) => ({
      locationId: l.locationId,
      windows: l.windows,
      sessions: sessions.filter(
        (s) =>
          s.date === date &&
          s.locationId === l.locationId &&
          s.status !== "cancelled",
      ),
    }));
  let open = 0;
  let booked = 0;
  let total = 0;
  for (const l of locations)
    for (const w of l.windows) {
      open += w.free;
      booked += w.booked;
      total += w.capacity;
    }
  const appts = locations.flatMap((l) => l.sessions);
  return {
    date,
    closed: capacity?.closed ?? false,
    locations,
    open,
    booked,
    total,
    appointments: appts.length,
    issues: appts.filter(needsAttention).length,
  };
}

/** Monday-to-Friday weeks covering a month. */
export function monthWeeks(year: number, month: number): ISODate[][] {
  const first = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const dow = new Date(`${first}T12:00:00`).getDay();
  let start = addDays(first, dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow);
  const weeks: ISODate[][] = [];
  const lastMonthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  while (start.slice(0, 7) <= lastMonthKey || weeks.length === 0) {
    weeks.push([0, 1, 2, 3, 4].map((i) => addDays(start, i)));
    start = addDays(start, 7);
    if (weeks.length > 6) break;
  }
  return weeks;
}

export function weekOf(date: ISODate): ISODate[] {
  const dow = new Date(`${date}T12:00:00`).getDay();
  const mon = addDays(date, dow === 0 ? -6 : 1 - dow);
  return [0, 1, 2, 3, 4].map((i) => addDays(mon, i));
}

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
