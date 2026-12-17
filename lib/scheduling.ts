import type { BookingHold, DiagoneLocation, GeoPoint, ISODate, Order, Technician, TimeWindow } from "@/types/domain";
import { addBusinessDays, demoNowStamp } from "@/lib/dates";

/** Default daily template: five 90-minute sessions. Settings, not hard-coded logic. */
export const TIME_WINDOWS: TimeWindow[] = [
  { id: "w1", start: "08:00", end: "09:30" },
  { id: "w2", start: "10:00", end: "11:30" },
  { id: "w3", start: "13:00", end: "14:30" },
  { id: "w4", start: "14:30", end: "16:00" },
  { id: "w5", start: "16:00", end: "17:30" },
];

export const HOLD_RULES = {
  verifyWithinBusinessDays: 1,
  decisionDeadlineBusinessDaysBefore: 2,
  releaseBusinessDaysBefore: 1,
  portalMinLeadBusinessDays: 3,
  reportDueBusinessDays: 2,
};

export function windowById(id: string | undefined): TimeWindow | undefined {
  return TIME_WINDOWS.find((w) => w.id === id);
}

/** Straight-line distance in miles (haversine). Driving distance comes later. */
export function distanceMiles(a: GeoPoint, b: GeoPoint): number {
  const R = 3958.8;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface LocationSuggestion {
  location: DiagoneLocation;
  miles: number;
  sameState: boolean;
}

/** Same-state Diagone locations closest first; if none in the state, nearest in other states. */
export function suggestLocations(from: { geo: GeoPoint; state: string }, locations: DiagoneLocation[]): LocationSuggestion[] {
  const all = locations
    .map((location) => ({ location, miles: distanceMiles(from.geo, location.geo), sameState: location.address.state === from.state }))
    .sort((a, b) => a.miles - b.miles);
  const same = all.filter((s) => s.sameState);
  return same.length > 0 ? same : all;
}

export interface Occupancy {
  /** technician id -> windows booked, keyed "date|windowId" */
  bookedByTech: Map<string, Set<string>>;
  /** unassigned holds per location, keyed "locationId|date|windowId" */
  unassignedHolds: Map<string, number>;
}

export function slotKey(date: ISODate, windowId: string) {
  return `${date}|${windowId}`;
}

export function buildOccupancy(orders: Order[], background: { technicianId: string; date: ISODate; windowId: string }[], excludeOrderId?: string): Occupancy {
  const bookedByTech = new Map<string, Set<string>>();
  const unassignedHolds = new Map<string, number>();
  const mark = (techId: string, key: string) => {
    if (!bookedByTech.has(techId)) bookedByTech.set(techId, new Set());
    bookedByTech.get(techId)!.add(key);
  };
  for (const b of background) mark(b.technicianId, slotKey(b.date, b.windowId));
  for (const o of orders) {
    if (o.id === excludeOrderId || !o.appointment) continue;
    const a = o.appointment;
    if (a.status === "cancelled" || a.status === "no_show") continue;
    if (o.hold && (o.hold.status === "released" || o.hold.status === "expired")) continue;
    if (a.technicianId) mark(a.technicianId, slotKey(a.date, a.windowId));
    else {
      const k = `${o.diagoneLocationId}|${a.date}|${a.windowId}`;
      unassignedHolds.set(k, (unassignedHolds.get(k) ?? 0) + 1);
    }
  }
  return { bookedByTech, unassignedHolds };
}

export function eligibleTechnicians(
  technicians: Technician[],
  locationId: string,
  testIds: string[],
  leave: { technicianId: string; date: ISODate }[] = [],
  date?: ISODate,
): Technician[] {
  return technicians.filter(
    (t) =>
      t.locationId === locationId &&
      testIds.every((id) => t.skills.includes(id)) &&
      !(date && leave.some((l) => l.technicianId === t.id && l.date === date)),
  );
}

export function freeTechnicians(
  occ: Occupancy,
  techs: Technician[],
  date: ISODate,
  windowId: string,
): Technician[] {
  return techs.filter((t) => !occ.bookedByTech.get(t.id)?.has(slotKey(date, windowId)));
}

/** Pooled window availability for the doctor: free eligible technicians minus unassigned holds. */
export function windowCapacity(occ: Occupancy, techs: Technician[], locationId: string, date: ISODate, windowId: string): number {
  const free = freeTechnicians(occ, techs, date, windowId).length;
  const holds = occ.unassignedHolds.get(`${locationId}|${date}|${windowId}`) ?? 0;
  return Math.max(0, free - holds);
}

export function computeHold(visitDate: ISODate, placedAt = demoNowStamp()): BookingHold {
  const placedDate = placedAt.slice(0, 10);
  return {
    status: "active",
    placedAt,
    verifyBy: `${addBusinessDays(placedDate, HOLD_RULES.verifyWithinBusinessDays)}T17:00:00`,
    decisionDeadline: `${addBusinessDays(visitDate, -HOLD_RULES.decisionDeadlineBusinessDaysBefore)}T17:00:00`,
    releaseAt: `${addBusinessDays(visitDate, -HOLD_RULES.releaseBusinessDaysBefore)}T17:00:00`,
  };
}

/** Deterministic background bookings so calendars look like a working clinic. */
export function generateBackgroundBookings(technicians: Technician[], dates: ISODate[], density = 0.6) {
  const out: { technicianId: string; date: ISODate; windowId: string }[] = [];
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (const date of dates)
    for (const t of technicians)
      for (const w of TIME_WINDOWS) if (rand() < density) out.push({ technicianId: t.id, date, windowId: w.id });
  return out;
}
