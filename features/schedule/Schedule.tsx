"use client";
import { navigateTo, RouteLink } from "@/context/Router";

import * as React from "react";
import {
  CalendarDays,
  CalendarX,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MapPin,
  User,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { toast } from "sonner";
import type { CalendarSession, ISODate } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { FilterSelect, SearchInput } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import {
  NextStepSummary,
  WarningMark,
} from "@/components/shared/NextStepSummary";
import { stepText } from "@/lib/next-step";
import { STATUS_META } from "@/lib/order-status";
import { useCalendar, useCapacity } from "@/lib/schedule-api";
import { windowById } from "@/lib/scheduling";
import { addDays, fmtLong, fmtTime } from "@/lib/dates";
import { todayAt } from "@/lib/deadlines";
import { cn } from "@/lib/utils";
import {
  monthWeeks,
  MONTH_NAMES,
  summarizeDay,
  weekOf,
  type DaySummary,
} from "./scheduleData";

export function Schedule() {
  const { role } = useAuth();
  if (role === "technician") return <TechSchedule />;
  if (role === "clinic") return <ClinicSchedule />;
  return <OpsSchedule />;
}

/** The date at the company's locations, not in UTC. */
const useToday = () => todayAt(useCatalog().reference?.diagoneLocations ?? []);

type View = "month" | "week" | "day";

function useMonthNav(initial: ISODate) {
  const [cursor, setCursor] = React.useState(initial);
  const y = Number(cursor.slice(0, 4));
  const m = Number(cursor.slice(5, 7)) - 1;
  /** Moves to another month and returns its first day, so a selection can follow. */
  const shiftMonth = (n: number): ISODate => {
    const first = new Date(Date.UTC(y, m + n, 1)).toISOString().slice(0, 10);
    setCursor(first);
    return first;
  };
  return { cursor, setCursor, y, m, shiftMonth };
}

const shortTime = (windowId: string) =>
  fmtTime(windowById(windowId)?.start ?? "00:00")
    .toLowerCase()
    .replace(" ", "");

/** The order's status, from the API, as a pill. */
function SessionStatusPill({ session }: { session: CalendarSession }) {
  const meta = STATUS_META[session.orderStatus];
  return <Pill tone={meta.tone}>{meta.label}</Pill>;
}

/** Sessions that still count on the calendar: a cancelled appointment does not. */
const activeSessions = (sessions: CalendarSession[]) =>
  sessions.filter((s) => s.status !== "cancelled");

/* ------------------------------------------------------------------------ */
/* Operations: utilisation calendar with open and scheduled slot detail      */
/* ------------------------------------------------------------------------ */

function OpsSchedule() {
  const catalog = useCatalog();
  const today = useToday();
  const [view, setView] = React.useState<View>("month");
  const nav = useMonthNav(today);
  const [selected, setSelected] = React.useState<ISODate>(today);
  const [mode, setMode] = React.useState<"open" | "scheduled">("open");
  const [collapsed, setCollapsed] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [locFilter, setLocFilter] = React.useState("all");
  const [stateFilter, setStateFilter] = React.useState("all");
  const [practiceFilter, setPracticeFilter] = React.useState("all");
  const [applied, setApplied] = React.useState({
    loc: "all",
    state: "all",
    practice: "all",
  });

  const weeks =
    view === "month"
      ? monthWeeks(nav.y, nav.m)
      : view === "week"
        ? [weekOf(selected)]
        : [];
  // The selected day always sits inside the loaded range: month moves select a day in the new month.
  const gridDays = weeks.flat();
  const from =
    gridDays.length && gridDays[0] < selected ? gridDays[0] : selected;
  const last = gridDays.at(-1);
  const to = last && last > selected ? last : selected;
  const range = { from, to };
  const capacity = useCapacity(range);
  const calendar = useCalendar(range);

  const locations = catalog.reference?.diagoneLocations ?? [];
  const states = [...new Set(locations.map((l) => l.address.state))].sort();
  const locationIds = new Set(
    locations
      .filter(
        (l) =>
          (applied.loc === "all" || l.id === applied.loc) &&
          (applied.state === "all" || l.address.state === applied.state),
      )
      .map((l) => l.id),
  );
  const sessions = activeSessions(calendar.sessions).filter(
    (s) => applied.practice === "all" || s.practiceId === applied.practice,
  );
  const capacityOn = new Map(capacity.days.map((d) => [d.date, d]));
  const summary = (d: ISODate) =>
    summarizeDay(d, capacityOn.get(d), sessions, locationIds);
  const day = summary(selected);

  const shift = (n: number) => {
    if (view === "month") {
      const first = nav.shiftMonth(n);
      const inMonth = monthWeeks(
        Number(first.slice(0, 4)),
        Number(first.slice(5, 7)) - 1,
      )
        .flat()
        .find((d) => d.slice(0, 7) === first.slice(0, 7));
      setSelected(
        today.slice(0, 7) === first.slice(0, 7) ? today : (inMonth ?? first),
      );
    } else {
      const next = addDays(selected, view === "week" ? 7 * n : n);
      setSelected(next);
      nav.setCursor(next);
    }
  };
  const title =
    view === "month"
      ? `${MONTH_NAMES[nav.m]} ${nav.y}`
      : view === "week"
        ? `${fmtLong(weekOf(selected)[0])} – ${fmtLong(weekOf(selected)[4])}`
        : fmtLong(selected);

  const search = () => {
    const text = q.trim().toLowerCase();
    if (!text) return;
    const hit = sessions.find(
      (s) =>
        s.orderNumber.toLowerCase().includes(text) ||
        s.patientName.toLowerCase().includes(text),
    );
    if (!hit)
      return toast.error("No appointment found in the dates shown", {
        description: q,
      });
    setSelected(hit.date);
    nav.setCursor(hit.date);
    setMode("scheduled");
    toast.info(`${hit.orderNumber} on ${fmtLong(hit.date)}`);
  };

  const loading =
    capacity.status === "loading" || calendar.status === "loading";
  const error = capacity.error ?? calendar.error;

  return (
    <div>
      <PageHeader title="Schedule" />
      <div className="flex flex-wrap items-end gap-2 border-b border-hairline bg-surface px-4 py-3 md:px-5">
        <FilterSelect
          label="Practices"
          value={practiceFilter}
          onChange={setPracticeFilter}
          options={[
            { value: "all", label: "All" },
            ...catalog.practices
              .filter((p) => p.status === "active")
              .map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <FilterSelect
          label="Location"
          value={locFilter}
          onChange={setLocFilter}
          options={[
            { value: "all", label: "All" },
            ...locations.map((l) => ({ value: l.id, label: l.name })),
          ]}
        />
        <FilterSelect
          label="State"
          value={stateFilter}
          onChange={setStateFilter}
          options={[
            { value: "all", label: "All" },
            ...states.map((st) => ({ value: st, label: st })),
          ]}
        />
        <Button
          onClick={() =>
            setApplied({
              loc: locFilter,
              state: stateFilter,
              practice: practiceFilter,
            })
          }
        >
          Apply
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setLocFilter("all");
            setStateFilter("all");
            setPracticeFilter("all");
            setApplied({ loc: "all", state: "all", practice: "all" });
          }}
        >
          Clear
        </Button>
      </div>
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={view} onValueChange={(v) => setView(v as View)}>
            <SelectTrigger className="w-28" aria-label="Calendar view">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="month">Month</SelectItem>
              <SelectItem value="week">Week</SelectItem>
              <SelectItem value="day">Day</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Previous"
              onClick={() => shift(-1)}
            >
              <ChevronLeft />
            </Button>
            <h2 className="min-w-44 text-center text-[14px] font-semibold">
              {title}
            </h2>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Next"
              onClick={() => shift(1)}
            >
              <ChevronRight />
            </Button>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelected(today);
              nav.setCursor(today);
            }}
          >
            Today
          </Button>
          <form
            className="ml-auto flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
          >
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Search appointment"
              className="w-56"
            />
          </form>
        </div>

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => {
              capacity.reload();
              calendar.reload();
            }}
          />
        ) : loading ? (
          <LoadingState />
        ) : (
          <>
            {weeks.length > 0 && (
              <section className="overflow-x-auto rounded-md border border-hairline bg-surface">
                <div className="grid min-w-[720px] grid-cols-5 border-b border-hairline bg-[#f9fafb] text-[11.5px] font-medium text-subtle">
                  {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
                    <div key={d} className="px-3 py-2">
                      {d}
                    </div>
                  ))}
                </div>
                <div className="min-w-[720px]">
                  {weeks.map((w) => (
                    <div
                      key={w[0]}
                      className="grid grid-cols-5 divide-x divide-hairline border-b border-hairline last:border-b-0"
                    >
                      {w.map((d) => (
                        <DayCell
                          key={d}
                          s={summary(d)}
                          today={d === today}
                          inMonth={
                            view !== "month" ||
                            Number(d.slice(5, 7)) - 1 === nav.m
                          }
                          active={d === selected}
                          onClick={() => setSelected(d)}
                          tall={view === "week"}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-md border border-hairline bg-surface">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-hairline px-4 py-3 text-[12.5px]">
                <span className="font-semibold">{fmtLong(selected)}</span>
                <span className="text-hairline">|</span>
                <span>
                  {day.locations.length}{" "}
                  {day.locations.length === 1 ? "location" : "locations"}
                </span>
                <span className="text-hairline">|</span>
                {day.closed ? (
                  <Pill tone="amber">Closed day</Pill>
                ) : (
                  <span>{day.open} open</span>
                )}
                <span className="text-hairline">|</span>
                <span>{day.appointments} appointments</span>
                {!day.closed && (
                  <>
                    <span className="text-hairline">|</span>
                    <span>
                      {day.booked} of {day.total} sessions taken
                    </span>
                  </>
                )}
                <div className="ml-auto flex items-center gap-2">
                  {!day.closed && (
                    <div
                      role="tablist"
                      className="inline-flex rounded-md border border-hairline p-0.5"
                    >
                      {(["open", "scheduled"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          role="tab"
                          aria-selected={mode === m}
                          onClick={() => setMode(m)}
                          className={cn(
                            "rounded px-3 py-1 text-[12px] font-medium capitalize",
                            mode === m
                              ? "bg-primary text-white"
                              : "text-subtle hover:text-ink",
                          )}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={collapsed ? "Expand" : "Collapse"}
                    onClick={() => setCollapsed(!collapsed)}
                  >
                    {collapsed ? <ChevronDown /> : <ChevronUp />}
                  </Button>
                </div>
              </div>
              {!collapsed && (
                <div className="divide-y divide-hairline">
                  {day.closed && day.locations.length > 0 && (
                    <p className="px-4 py-3 text-[12.5px] text-muted">
                      This day was closed after visits were booked. They still
                      stand unless you move or cancel them. No new visits can be
                      booked.
                    </p>
                  )}
                  {day.locations.length === 0 && (
                    <EmptyState
                      compact
                      icon={CalendarX}
                      title="No sessions this day"
                      body="It is a weekend, a holiday or a closed day, or no location matches the filters."
                    />
                  )}
                  {day.locations.map((ld, i) => {
                    const loc = catalog.location(ld.locationId);
                    const color = [
                      "#2563eb",
                      "#16a34a",
                      "#f97316",
                      "#a855f7",
                      "#0ea5e9",
                    ][i % 5];
                    return (
                      <div
                        key={ld.locationId}
                        className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center"
                      >
                        <div className="flex w-64 shrink-0 items-start gap-2">
                          <span
                            className="mt-0.5 h-9 w-1 rounded"
                            style={{ background: color }}
                          />
                          <div>
                            <p className="text-[12.5px] font-semibold">
                              {loc?.name ?? "Location"}
                            </p>
                            {loc && (
                              <Tooltip
                                content={`${loc.address.line1}, ${loc.address.city}`}
                              >
                                <a
                                  href={`https://maps.google.com/?q=${encodeURIComponent(loc.address.line1 + " " + loc.address.city)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11.5px] text-primary hover:underline"
                                >
                                  Show direction
                                </a>
                              </Tooltip>
                            )}
                          </div>
                        </div>
                        {mode === "open" && !day.closed ? (
                          <div className="flex flex-wrap gap-2">
                            {ld.windows.map((w) => {
                              const full = w.free === 0;
                              return (
                                <Tooltip
                                  key={w.windowId}
                                  content={
                                    w.capacity === 0
                                      ? "No technician works this time"
                                      : full
                                        ? "Fully booked"
                                        : `${w.free} of ${w.capacity} technicians free`
                                  }
                                >
                                  <span
                                    className={cn(
                                      "num inline-flex items-center gap-1.5 rounded border border-dashed px-2 py-1 text-[12px]",
                                      full ? "text-slate-400 line-through" : "",
                                    )}
                                    style={{
                                      borderColor: full ? "#d0d5dd" : color,
                                      color: full ? undefined : color,
                                    }}
                                  >
                                    {shortTime(w.windowId)}
                                    {!full && (
                                      <span className="rounded bg-slate-100 px-1 text-[10.5px] text-ink no-underline">
                                        {w.free}
                                      </span>
                                    )}
                                  </span>
                                </Tooltip>
                              );
                            })}
                          </div>
                        ) : (
                          <ScheduledList sessions={ld.sessions} />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </PageBody>
    </div>
  );
}

function ScheduledList({ sessions }: { sessions: CalendarSession[] }) {
  if (!sessions.length)
    return (
      <p className="text-[12px] text-subtle">
        No appointments at this location.
      </p>
    );
  return (
    <ul className="min-w-0 flex-1 divide-y divide-hairline">
      {sessions.map((s) => (
        <li
          key={s.id}
          className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2 text-[12.5px] first:pt-0 last:pb-0"
        >
          <span className="num w-16 text-subtle">
            {fmtTime(windowById(s.windowId)?.start ?? "00:00")}
          </span>
          <span className="flex w-56 flex-wrap items-center gap-2">
            <RouteLink
              to={`order-${s.orderId}`}
              className="font-medium hover:text-primary hover:underline"
            >
              {s.patientName}
            </RouteLink>
            <SessionStatusPill session={s} />
          </span>
          <div className="min-w-0 flex-1 basis-64">
            <NextStepSummary
              orderId={s.orderId}
              nextStep={s.nextStep}
              warnings={s.warnings}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function DayCell({
  s,
  today,
  inMonth,
  active,
  onClick,
  tall,
}: {
  s: DaySummary;
  today: boolean;
  inMonth: boolean;
  active: boolean;
  onClick: () => void;
  tall?: boolean;
}) {
  const pct = s.total ? Math.round((s.booked / s.total) * 100) : 0;
  const open = s.locations.length > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex flex-col gap-1.5 p-2.5 text-left transition hover:bg-slate-50",
        tall ? "min-h-36" : "min-h-28",
        !inMonth && "bg-slate-50/60 text-slate-400",
        active && "z-10 outline outline-2 -outline-offset-2 outline-primary",
      )}
      aria-pressed={active}
      aria-label={`${fmtLong(s.date)}: ${s.closed ? "closed" : `${s.open} open`}, ${s.appointments} appointments`}
    >
      <div className="flex items-center justify-between">
        <span
          className={cn(
            "num grid size-6 place-items-center rounded-full text-[12px] font-semibold",
            today && "bg-primary text-white",
          )}
        >
          {Number(s.date.slice(8))}
        </span>
        {s.issues > 0 && inMonth && (
          <Tooltip content="Appointments with a warning or a next step for you">
            <span className="num rounded-full bg-accent px-1.5 text-[10.5px] font-semibold text-white">
              {s.issues}
            </span>
          </Tooltip>
        )}
      </div>
      {open ? (
        <>
          <div className="space-y-0.5 text-[11px] text-muted">
            <p className="flex items-center gap-1">
              <MapPin className="size-3" /> {s.locations.length}{" "}
              {s.locations.length === 1 ? "location" : "locations"}
            </p>
            <p className="flex items-center gap-1">
              {s.closed ? (
                <span className="flex items-center gap-1 font-medium text-amber-700">
                  <CalendarX className="size-3" /> Closed day
                </span>
              ) : (
                <>
                  <CalendarDays className="size-3" /> {s.open} open
                </>
              )}
            </p>
            <p className="flex items-center gap-1">
              <User className="size-3" /> {s.appointments}{" "}
              {s.appointments === 1 ? "appt" : "appts"}
            </p>
          </div>
          {!s.closed && (
            <div className="mt-auto flex items-center gap-1.5">
              <div className="h-1.5 flex-1 rounded-full bg-slate-100">
                <div
                  className={cn(
                    "h-1.5 rounded-full",
                    pct > 85
                      ? "bg-accent"
                      : pct > 60
                        ? "bg-amber-500"
                        : "bg-emerald-500",
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="num text-[10.5px] text-subtle">{pct}%</span>
            </div>
          )}
        </>
      ) : (
        <p className="text-[11px] text-slate-400">Closed</p>
      )}
    </button>
  );
}

/* ------------------------------------------------------------------------ */
/* Clinic: month calendar of the practice's appointments                      */
/* ------------------------------------------------------------------------ */

function ClinicSchedule() {
  const today = useToday();
  const nav = useMonthNav(today);
  const weeks = monthWeeks(nav.y, nav.m);
  const from = weeks[0][0];
  const to = weeks.at(-1)![4];
  const range = { from, to };
  // The API returns only this practice's sessions.
  const calendar = useCalendar(range);
  const sessions = activeSessions(calendar.sessions);
  return (
    <div>
      <PageHeader
        title="Schedule"
        actions={
          <Button onClick={() => navigateTo("new-order")}>
            Create patient order
          </Button>
        }
      />
      <PageBody>
        <div className="flex items-center gap-2">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Previous month"
            onClick={() => nav.shiftMonth(-1)}
          >
            <ChevronLeft />
          </Button>
          <h2 className="min-w-40 text-center text-[14px] font-semibold">
            {MONTH_NAMES[nav.m]} {nav.y}
          </h2>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Next month"
            onClick={() => nav.shiftMonth(1)}
          >
            <ChevronRight />
          </Button>
          <div className="ml-auto flex items-center gap-4 text-[11.5px] text-subtle">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-primary" /> Booked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full border border-primary" />{" "}
              Requested
            </span>
          </div>
        </div>
        {calendar.error ? (
          <ErrorState message={calendar.error} onRetry={calendar.reload} />
        ) : calendar.status === "loading" ? (
          <LoadingState />
        ) : (
          <section className="overflow-x-auto rounded-md border border-hairline bg-surface">
            <div className="grid min-w-[720px] grid-cols-5 border-b border-hairline bg-[#f9fafb] text-[11.5px] font-medium text-subtle">
              {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
                <div key={d} className="px-3 py-2">
                  {d}
                </div>
              ))}
            </div>
            {weeks.map((w) => (
              <div
                key={w[0]}
                className="grid min-w-[720px] grid-cols-5 divide-x divide-hairline border-b border-hairline last:border-b-0"
              >
                {w.map((d) => {
                  const appts = sessions.filter((s) => s.date === d);
                  const inMonth = Number(d.slice(5, 7)) - 1 === nav.m;
                  return (
                    <div
                      key={d}
                      className={cn(
                        "min-h-28 space-y-1 p-2",
                        !inMonth && "bg-slate-50/60",
                      )}
                    >
                      <span
                        className={cn(
                          "num grid size-6 place-items-center rounded-full text-[12px] font-semibold",
                          d === today && "bg-primary text-white",
                          !inMonth && "text-slate-400",
                        )}
                      >
                        {Number(d.slice(8))}
                      </span>
                      {appts.map((s) => {
                        const booked = s.status !== "requested";
                        return (
                          <Tooltip key={s.id} content={stepText(s)}>
                            <RouteLink
                              to={`order-${s.orderId}`}
                              className="flex items-center gap-1.5 rounded px-1 py-0.5 text-[11.5px] hover:bg-slate-50"
                            >
                              <span
                                className={cn(
                                  "size-2 shrink-0 rounded-full",
                                  booked
                                    ? "bg-primary"
                                    : "border border-primary",
                                )}
                              />
                              <span className="num text-subtle">
                                {shortTime(s.windowId)}
                              </span>
                              <span className="truncate font-medium">
                                {s.patientName}
                              </span>
                              <WarningMark warnings={s.warnings} />
                            </RouteLink>
                          </Tooltip>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </section>
        )}
      </PageBody>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Technician: week time grid                                                 */
/* ------------------------------------------------------------------------ */

const HOURS = Array.from({ length: 11 }, (_, i) => 7 + i); // 7am .. 5pm rows

function TechSchedule() {
  const catalog = useCatalog();
  const today = useToday();
  const [anchor, setAnchor] = React.useState(today);
  const [practice, setPractice] = React.useState("all");
  const week = weekOf(anchor);
  const from = week[0];
  const to = week[4];
  const range = { from, to };
  // The API returns only this technician's own sessions.
  const calendar = useCalendar(range);
  const all = activeSessions(calendar.sessions);
  const practices = [
    ...new Map(all.map((s) => [s.practiceId, s.practiceName])).entries(),
  ];
  const mine = all.filter(
    (s) => practice === "all" || s.practiceId === practice,
  );
  const toMin = (hhmm: string) =>
    Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  const ROW = 44;
  return (
    <div>
      <PageHeader title="Schedule" />
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Practice"
            value={practice}
            onChange={setPractice}
            options={[
              { value: "all", label: "All" },
              ...practices.map(([id, name]) => ({ value: id, label: name })),
            ]}
          />
          <div className="ml-auto flex items-center gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Previous week"
              onClick={() => setAnchor(addDays(anchor, -7))}
            >
              <ChevronLeft />
            </Button>
            <span className="min-w-52 text-center text-[13px] font-semibold">
              {fmtLong(week[0])} – {fmtLong(week[4])}
            </span>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Next week"
              onClick={() => setAnchor(addDays(anchor, 7))}
            >
              <ChevronRight />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAnchor(today)}
            >
              This week
            </Button>
          </div>
        </div>
        {calendar.error ? (
          <ErrorState message={calendar.error} onRetry={calendar.reload} />
        ) : calendar.status === "loading" ? (
          <LoadingState />
        ) : (
          <section className="overflow-x-auto rounded-md border border-hairline bg-surface">
            <div
              className="grid min-w-[760px]"
              style={{ gridTemplateColumns: "56px repeat(5, 1fr)" }}
            >
              <div className="border-b border-hairline bg-[#f9fafb]" />
              {week.map((d) => (
                <div
                  key={d}
                  className={cn(
                    "border-b border-l border-hairline bg-[#f9fafb] px-2 py-2 text-[12px] font-medium",
                    d === today && "text-primary",
                  )}
                >
                  {new Date(`${d}T12:00:00`).toLocaleDateString("en-US", {
                    weekday: "short",
                  })}{" "}
                  <span className="num">{Number(d.slice(8))}</span>
                </div>
              ))}
              <div>
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="num border-b border-hairline pr-2 pt-1 text-right text-[10.5px] text-subtle"
                    style={{ height: ROW }}
                  >
                    {h > 12 ? h - 12 : h} {h >= 12 ? "PM" : "AM"}
                  </div>
                ))}
              </div>
              {week.map((d) => (
                <div key={d} className="relative border-l border-hairline">
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="border-b border-hairline"
                      style={{ height: ROW }}
                    />
                  ))}
                  {mine
                    .filter((s) => s.date === d)
                    .map((s) => {
                      const w = windowById(s.windowId);
                      if (!w) return null;
                      const top = ((toMin(w.start) - 7 * 60) / 60) * ROW;
                      const height =
                        ((toMin(w.end) - toMin(w.start)) / 60) * ROW - 3;
                      const color =
                        catalog.practice(s.practiceId)?.color ?? "#2563eb";
                      return (
                        <Tooltip key={s.id} content={stepText(s)}>
                          <RouteLink
                            to={`order-${s.orderId}`}
                            className="absolute inset-x-1 overflow-hidden rounded border-l-4 px-2 py-1 text-[11px] shadow-xs hover:brightness-95"
                            style={{
                              top,
                              height,
                              borderColor: color,
                              background: `${color}1a`,
                            }}
                          >
                            <p className="flex items-center gap-1 font-semibold">
                              <WarningMark warnings={s.warnings} />
                              <span className="truncate">{s.patientName}</span>
                            </p>
                            <p className="truncate text-muted">
                              {s.practiceName}
                            </p>
                            <p className="num truncate text-subtle">
                              {fmtTime(w.start)} · {s.testCount}{" "}
                              {s.testCount === 1 ? "test" : "tests"}
                            </p>
                          </RouteLink>
                        </Tooltip>
                      );
                    })}
                </div>
              ))}
            </div>
          </section>
        )}
      </PageBody>
    </div>
  );
}
