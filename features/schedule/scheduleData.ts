import type { ISODate, Order, SlotConfig } from "@/types/domain";
import { backgroundBookings, diagoneLocations, technicianLeave, technicians } from "@/mockData";
import { buildOccupancy, freeTechnicians, TIME_WINDOWS, type Occupancy } from "@/lib/scheduling";
import { addDays, isBusinessDay } from "@/lib/dates";

export interface WindowState {
  windowId: string;
  capacity: number; // technicians working this window
  booked: number; // sessions taken (background + demo orders)
  free: number;
  isNew: boolean;
}

export interface LocationDay {
  locationId: string;
  windows: WindowState[];
  orders: Order[];
}

export interface DaySummary {
  date: ISODate;
  locations: LocationDay[];
  open: number;
  booked: number;
  total: number;
  appointments: number;
  issues: number;
}

/** Windows a location publishes on a date, from its open-slot configs. */
export function windowsFor(configs: SlotConfig[], locationId: string, date: ISODate): { id: string; isNew: boolean }[] {
  if (!isBusinessDay(date)) return [];
  const active = configs.filter((c) => c.locationId === locationId && c.startDate <= date && c.endDate >= date);
  const ids = new Set(active.flatMap((c) => c.windows));
  const fresh = new Set(active.filter((c) => c.createdAt >= "2026-12-15").flatMap((c) => c.windows));
  return TIME_WINDOWS.filter((w) => ids.has(w.id)).map((w) => ({ id: w.id, isNew: fresh.has(w.id) }));
}

export function makeOccupancy(orders: Order[]): Occupancy {
  return buildOccupancy(orders, backgroundBookings);
}

export function summarizeDay(date: ISODate, orders: Order[], configs: SlotConfig[], occ: Occupancy, locationIds: string[]): DaySummary {
  const locations: LocationDay[] = [];
  let open = 0;
  let booked = 0;
  let total = 0;
  for (const locationId of locationIds) {
    const techs = technicians.filter((t) => t.locationId === locationId && !technicianLeave.some((l) => l.technicianId === t.id && l.date === date));
    const wins = windowsFor(configs, locationId, date);
    if (!wins.length) continue;
    const dayOrders = orders.filter(
      (o) => o.diagoneLocationId === locationId && o.appointment?.date === date && !["cancelled", "draft"].includes(o.status) && o.appointment.status !== "cancelled",
    );
    const windows = wins.map(({ id, isNew }) => {
      const free = freeTechnicians(occ, techs, date, id).length;
      const holds = occ.unassignedHolds.get(`${locationId}|${date}|${id}`) ?? 0;
      const f = Math.max(0, free - holds);
      return { windowId: id, capacity: techs.length, booked: techs.length - f, free: f, isNew };
    });
    windows.forEach((w) => {
      open += w.free;
      booked += w.booked;
      total += w.capacity;
    });
    locations.push({ locationId, windows, orders: dayOrders });
  }
  const appts = locations.flatMap((l) => l.orders);
  return {
    date,
    locations,
    open,
    booked,
    total,
    appointments: appts.length,
    issues: appts.filter((o) => o.status === "new" || (o.status === "insurance_verified" && !o.patientCallConfirmed) || o.status === "no_show").length,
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

export const ALL_LOCATION_IDS = diagoneLocations.map((l) => l.id);
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
