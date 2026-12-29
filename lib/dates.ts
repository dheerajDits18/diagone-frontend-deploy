import type { ISODate, ISODateTime } from "@/types/domain";

/**
 * Demo clock. The mockup runs against a fixed "now" so every hold, deadline and
 * due date in the sample data stays meaningful whenever it is opened.
 */
export const DEMO_TODAY: ISODate = "2026-12-15";
export const DEMO_NOW: ISODateTime = "2026-12-15T09:30:00";

/** Diagone business holidays used by the hold calculator. */
export const HOLIDAYS: ISODate[] = ["2026-12-25", "2027-01-01"];

function toUTC(date: ISODate): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function fromUTC(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: ISODate, n: number): ISODate {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}

export function isBusinessDay(date: ISODate): boolean {
  const day = toUTC(date).getUTCDay();
  return day !== 0 && day !== 6 && !HOLIDAYS.includes(date);
}

export function addBusinessDays(date: ISODate, n: number): ISODate {
  let cur = date;
  let remaining = Math.abs(n);
  const step = n >= 0 ? 1 : -1;
  while (remaining > 0) {
    cur = addDays(cur, step);
    if (isBusinessDay(cur)) remaining--;
  }
  return cur;
}

export function nextBusinessDays(
  from: ISODate,
  count: number,
  startOffset = 0,
): ISODate[] {
  const out: ISODate[] = [];
  let cur = startOffset > 0 ? addBusinessDays(from, startOffset) : from;
  if (!isBusinessDay(cur)) cur = addBusinessDays(cur, 1);
  while (out.length < count) {
    out.push(cur);
    cur = addBusinessDays(cur, 1);
  }
  return out;
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(a).getTime() - toUTC(b).getTime()) / 86_400_000);
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "Tue 22 Dec" */
export function fmtDate(date: ISODate | undefined, withYear = false): string {
  if (!date) return "—";
  const d = toUTC(date.slice(0, 10));
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}${withYear ? ` ${d.getUTCFullYear()}` : ""}`;
}

/** "08:00" -> "8:00 AM" */
export function fmtTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** "2026-12-15T09:30:00" -> "Tue 15 Dec, 9:30 AM" */
export function fmtDateTime(dt: ISODateTime | undefined): string {
  if (!dt) return "—";
  return `${fmtDate(dt.slice(0, 10))}, ${fmtTime(dt.slice(11, 16))}`;
}

export function fmtDob(dob: ISODate): string {
  const [y, m, d] = dob.split("-");
  return `${m}/${d}/${y}`;
}

export function ageOn(dob: ISODate, on: ISODate = DEMO_TODAY): number {
  const [by, bm, bd] = dob.split("-").map(Number);
  const [y, m, d] = on.split("-").map(Number);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age--;
  return age;
}

/** A live wall-clock timestamp on the demo date (keeps the real time of day for new events). */
export function demoNowStamp(): ISODateTime {
  const t = new Date();
  const hh = String(t.getHours()).padStart(2, "0");
  const mm = String(t.getMinutes()).padStart(2, "0");
  const ss = String(t.getSeconds()).padStart(2, "0");
  return `${DEMO_TODAY}T${hh}:${mm}:${ss}`;
}

export function relativeDay(date: ISODate): string {
  const diff = diffDays(date, DEMO_TODAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff < 0) return `${-diff} days ago`;
  return `In ${diff} days`;
}

/** Every Monday-to-Friday date from start to end, inclusive. */
export function businessDaysBetween(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  let d = start;
  while (d <= end) {
    const day = new Date(`${d}T12:00:00`).getDay();
    if (day !== 0 && day !== 6) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

/** "2h ago" style label measured from the demo clock. */
export function timeAgo(at: ISODateTime): string {
  const now = new Date(DEMO_NOW).getTime();
  const then = new Date(at).getTime();
  const mins = Math.round((now - then) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** "Apr 18, 2026 at 10:23 AM" as used in activity logs. */
export function fmtStamp(at: ISODateTime): string {
  const d = new Date(at);
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} at ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

/** "Dec 18, 2026 at 3:05 PM CST": the viewer's local time with its zone, for activity lists. */
export function fmtStampZone(at: ISODateTime): string {
  return fmtStampIn(at);
}

/** The same, in a location's time zone: deadlines are at 5:00 PM there, wherever the viewer is. */
export function fmtStampIn(at: ISODateTime, timeZone?: string): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone,
  });
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone })} at ${time}`;
}

/** "December 18, 2026" */
export function fmtLong(date: ISODate): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** "MM/DD/YYYY" */
export function fmtUS(date: ISODate | undefined): string {
  if (!date) return "—";
  const [y, m, d] = date.split("-");
  return `${m}/${d}/${y}`;
}

/** Today as YYYY-MM-DD in UTC. For a date at a location, use `todayIn` or `todayAt` from lib/deadlines. */
export function todayISO(): ISODate {
  return new Date().toISOString().slice(0, 10);
}
