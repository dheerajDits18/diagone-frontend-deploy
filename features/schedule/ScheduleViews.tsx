"use client";

import * as React from "react";
import {
  CalendarDays,
  CalendarX,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutGrid,
  List,
  MapPin,
  UserRound,
} from "lucide-react";
import { navigateTo } from "@/context/Router";
import { useCatalog } from "@/context/Catalog";
import type { CalendarSession, ISODate } from "@/types/domain";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { Pill } from "@/components/shared/StatusPill";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  NextStepSummary,
  WarningMark,
} from "@/components/shared/NextStepSummary";
import { stepText } from "@/lib/next-step";
import { STATUS_META, type Tone } from "@/lib/order-status";
import { windowById } from "@/lib/scheduling";
import { addDays, fmtLong, fmtTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  MONTH_NAMES,
  monthWeeks,
  weekOf,
  type DaySummary,
} from "./scheduleData";

/* ------------------------------------------------------------------------ */
/* Navigation state shared by every role's schedule                          */
/* ------------------------------------------------------------------------ */

export type CalView = "day" | "week" | "month";
export type Layout = "grid" | "list";

/** Which dates the schedule shows, and how. The loaded range follows the view. */
export function useScheduleNav(today: ISODate, initialView: CalView = "week") {
  const [view, setView] = React.useState<CalView>(initialView);
  const [layout, setLayout] = React.useState<Layout>("grid");
  const [selected, setSelected] = React.useState<ISODate>(today);

  const y = Number(selected.slice(0, 4));
  const m = Number(selected.slice(5, 7)) - 1;
  const weeks = view === "month" ? monthWeeks(y, m) : [];
  const days: ISODate[] =
    view === "month"
      ? weeks.flat()
      : view === "week"
        ? weekOf(selected)
        : [selected];
  const range = { from: days[0], to: days[days.length - 1] };

  const shift = (n: number) => {
    if (view === "month") {
      const first = new Date(Date.UTC(y, m + n, 1)).toISOString().slice(0, 10);
      setSelected(today.slice(0, 7) === first.slice(0, 7) ? today : first);
    } else {
      setSelected(addDays(selected, view === "week" ? 7 * n : n));
    }
  };

  const title =
    view === "month"
      ? `${MONTH_NAMES[m]} ${y}`
      : view === "week"
        ? `${fmtLong(days[0])} – ${fmtLong(days[4])}`
        : fmtLong(selected);

  return {
    today,
    view,
    setView,
    layout,
    setLayout,
    selected,
    setSelected,
    weeks,
    days,
    range,
    shift,
    title,
    month: m,
  };
}

export type ScheduleNav = ReturnType<typeof useScheduleNav>;

/* ------------------------------------------------------------------------ */
/* Helpers                                                                   */
/* ------------------------------------------------------------------------ */

const toMin = (hhmm: string) =>
  Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

export const sessionTime = (s: CalendarSession) => {
  const w = windowById(s.windowId);
  return w ? `${fmtTime(w.start)} – ${fmtTime(w.end)}` : "Time not set";
};

const byTime = (a: CalendarSession, b: CalendarSession) =>
  a.date.localeCompare(b.date) ||
  (windowById(a.windowId)?.start ?? "").localeCompare(
    windowById(b.windowId)?.start ?? "",
  ) ||
  a.patientName.localeCompare(b.patientName);

const weekday = (d: ISODate, style: "short" | "long" = "short") =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: style });

const APPOINTMENT_LABEL: Record<CalendarSession["status"], string> = {
  requested: "Requested",
  scheduled: "Booked",
  in_progress: "In progress",
  completed: "Completed",
  no_show: "No-show",
  cancelled: "Cancelled",
};

/** Event colours by the order's status tone (Clinova calendar blocks: tint, left bar, coloured text). */
const EVENT_TONE: Record<Tone, string> = {
  neutral: "border-l-field bg-surface-2 text-muted",
  emerald: "border-l-ok bg-ok-soft text-ok-text",
  amber: "border-l-warn bg-warn-soft text-warn-text",
  rose: "border-l-danger bg-danger-soft text-danger-text",
  teal: "border-l-primary bg-primary-soft text-primary-text",
  blue: "border-l-info bg-info-soft text-info-text",
  violet: "border-l-chart-violet bg-violet-50 text-violet-700",
  dark: "border-l-deep bg-surface-2 text-ink",
};

const toneOf = (s: CalendarSession) => STATUS_META[s.orderStatus].tone;

function StatusPill({ session }: { session: CalendarSession }) {
  const meta = STATUS_META[session.orderStatus];
  return <Pill tone={meta.tone}>{meta.label}</Pill>;
}

/* ------------------------------------------------------------------------ */
/* Toolbar                                                                   */
/* ------------------------------------------------------------------------ */

function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; title?: string }[];
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex rounded-ctl bg-surface-2 p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          title={o.title}
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-[9px] px-3 text-[13px] transition [&_svg]:size-4",
            value === o.value
              ? "bg-surface font-semibold text-ink shadow-card"
              : "font-medium text-subtle hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ScheduleToolbar({ nav }: { nav: ScheduleNav }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous"
          onClick={() => nav.shift(-1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next"
          onClick={() => nav.shift(1)}
        >
          <ChevronRight />
        </Button>
        <Button variant="outline" onClick={() => nav.setSelected(nav.today)}>
          Today
        </Button>
      </div>
      <h2 className="font-display text-lg font-bold text-ink">{nav.title}</h2>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Segmented
          label="Calendar range"
          value={nav.view}
          onChange={nav.setView}
          options={[
            { value: "day", label: "Day" },
            { value: "week", label: "Week" },
            { value: "month", label: "Month" },
          ]}
        />
        <Segmented
          label="Layout"
          value={nav.layout}
          onChange={nav.setLayout}
          options={[
            {
              value: "grid",
              label: (
                <>
                  <LayoutGrid aria-hidden /> Grid
                </>
              ),
              title: "Calendar grid",
            },
            {
              value: "list",
              label: (
                <>
                  <List aria-hidden /> List
                </>
              ),
              title: "List of appointments",
            },
          ]}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Stat tiles                                                                */
/* ------------------------------------------------------------------------ */

export function StatTiles({
  items,
}: {
  items: { label: string; value: number; unit: string }[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((it) => (
        <div key={it.label} className="rounded-[13px] bg-surface-2 px-4 py-3">
          <span className="block text-[11.5px] text-subtle">{it.label}</span>
          <b className="num font-display text-xl font-bold text-ink">
            {it.value}
          </b>
          <small className="ml-1 text-[12px] text-subtle">{it.unit}</small>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Week and day time grid                                                    */
/* ------------------------------------------------------------------------ */

/* ------------------------------------------------------------------------ */
/* Capacity and legend (shared by the month and the week/day grids)          */
/* ------------------------------------------------------------------------ */

/** "3 free" (sessions still open), "Full", "Closed" or "No sessions", from the API's capacity. */
function FreeBadge({ s }: { s: DaySummary }) {
  if (s.closed)
    return (
      <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn-text">
        Closed
      </span>
    );
  if (s.locations.length === 0 || s.total === 0)
    return (
      <span className="text-[11px] font-medium text-subtle">No sessions</span>
    );
  return s.open > 0 ? (
    <span className="num rounded-full bg-ok-soft px-2 py-0.5 text-[11px] font-semibold text-ok-text">
      {s.open} free
    </span>
  ) : (
    <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger-text">
      Full
    </span>
  );
}

/**
 * How much of the day's capacity is taken: "2 of 5 booked" with a meter. One segment per session
 * when there are few, a filled bar when there are many. Hidden when nothing is booked.
 */
function BookedMeter({ s, className }: { s: DaySummary; className?: string }) {
  if (s.closed || s.total === 0 || s.booked === 0) return null;
  const pct = Math.round((s.booked / s.total) * 100);
  const tone = pct >= 100 ? "bg-danger" : pct > 60 ? "bg-warn" : "bg-primary";
  return (
    <Tooltip
      content={`${s.booked} of ${s.total} sessions booked, ${s.open} still free`}
    >
      <div className={cn("w-full", className)}>
        <div className="mb-1 flex items-baseline justify-between gap-2 text-[11px]">
          <span className="text-subtle">Booked</span>
          <span className="num font-semibold text-ink">
            {s.booked}
            <span className="font-normal text-subtle"> / {s.total}</span>
          </span>
        </div>
        {s.total <= 12 ? (
          <div className="flex gap-[3px]" aria-hidden>
            {Array.from({ length: s.total }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  i < s.booked
                    ? tone
                    : "bg-surface-2 ring-1 ring-inset ring-hairline",
                )}
              />
            ))}
          </div>
        ) : (
          <div
            className="h-1.5 overflow-hidden rounded-full bg-surface-2"
            aria-hidden
          >
            <div
              className={cn("h-full rounded-full", tone)}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>
    </Tooltip>
  );
}

const TONE_SWATCH: Record<Tone, string> = {
  neutral: "border-l-field bg-surface-2",
  emerald: "border-l-ok bg-ok-soft",
  amber: "border-l-warn bg-warn-soft",
  rose: "border-l-danger bg-danger-soft",
  teal: "border-l-primary bg-primary-soft",
  blue: "border-l-info bg-info-soft",
  violet: "border-l-chart-violet bg-violet-50",
  dark: "border-l-deep bg-surface-2",
};

/** Key for the grid: the order statuses in view and their colours, solid vs dashed, and the capacity marks. */
function ScheduleLegend({
  sessions,
  capacity,
}: {
  sessions: CalendarSession[];
  capacity: boolean;
}) {
  const statuses = [...new Set(sessions.map((s) => s.orderStatus))].sort(
    (a, b) => STATUS_META[a].stage - STATUS_META[b].stage,
  );
  const hasRequested = sessions.some((s) => s.status === "requested");
  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-3 border-t border-line-soft px-5 py-4 text-[12px] text-muted">
      <div className="min-w-0">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle">
          Visit colour = order status
        </p>
        {statuses.length ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
            {statuses.map((st) => (
              <span key={st} className="inline-flex items-center gap-1.5">
                <span
                  className={cn(
                    "h-3.5 w-5 rounded-[4px] border-l-[3px]",
                    TONE_SWATCH[STATUS_META[st].tone],
                  )}
                />
                {STATUS_META[st].label}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-subtle">No visits in view.</span>
        )}
      </div>
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle">
          Booking
        </p>
        <div className="flex flex-wrap gap-x-3 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-5 rounded-[4px] border-l-[3px] border-l-primary bg-primary-soft" />
            Time confirmed
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5",
              !hasRequested && "opacity-60",
            )}
          >
            <span className="h-3.5 w-5 rounded-[4px] border border-dashed border-primary border-l-[3px] bg-primary-soft" />
            Requested, not yet confirmed
          </span>
        </div>
      </div>
      {capacity && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle">
            Capacity per day
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="rounded-full bg-ok-soft px-2 py-0.5 text-[11px] font-semibold text-ok-text">
                3 free
              </span>
              sessions still open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="flex w-10 gap-[3px]">
                <span className="h-1.5 flex-1 rounded-full bg-primary" />
                <span className="h-1.5 flex-1 rounded-full bg-primary" />
                <span className="h-1.5 flex-1 rounded-full bg-surface-2 ring-1 ring-inset ring-hairline" />
              </span>
              booked of all sessions
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

const FIRST_HOUR = 8;
const LAST_HOUR = 18;
const ROW = 64;

function EventBlock({
  session,
  onOpen,
  compact,
}: {
  session: CalendarSession;
  onOpen: (s: CalendarSession) => void;
  compact?: boolean;
}) {
  const w = windowById(session.windowId);
  const requested = session.status === "requested";
  return (
    <button
      type="button"
      onClick={() => onOpen(session)}
      className={cn(
        "flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[10px] border-l-[3px] px-2 py-1.5 text-left text-[11.5px] leading-tight transition hover:brightness-[0.97] focus-visible:ring-[0.2rem] focus-visible:ring-primary/25",
        EVENT_TONE[toneOf(session)],
        requested && "border border-dashed border-l-[3px]",
      )}
      title={`${session.patientName} · ${sessionTime(session)} · ${stepText(session)}`}
    >
      <span className="num opacity-80">{w ? fmtTime(w.start) : ""}</span>
      <span className="flex min-w-0 items-center gap-1">
        <span className="truncate font-semibold">{session.patientName}</span>
        <WarningMark warnings={session.warnings} />
      </span>
      {!compact && (
        <span className="truncate opacity-80">{session.practiceName}</span>
      )}
    </button>
  );
}

export function TimeGrid({
  nav,
  sessions,
  onOpen,
  summary,
}: {
  nav: ScheduleNav;
  sessions: CalendarSession[];
  onOpen: (s: CalendarSession) => void;
  /** Operations only: capacity for each day, from the API. */
  summary?: (d: ISODate) => DaySummary;
}) {
  const days = nav.view === "day" ? [nav.selected] : nav.days;
  const max = nav.view === "day" ? 6 : 2;
  const hours = Array.from(
    { length: LAST_HOUR - FIRST_HOUR },
    (_, i) => FIRST_HOUR + i,
  );

  return (
    <section className="overflow-hidden rounded-card border border-line-soft bg-surface shadow-card">
      <div className="overflow-x-auto">
        <div
          className={cn(
            "grid",
            nav.view === "day" ? "min-w-[520px]" : "min-w-[680px]",
          )}
          style={{
            gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="sticky left-0 border-b border-hairline bg-surface-2" />
          {days.map((d) => {
            const cap = summary?.(d);
            return (
              <div
                key={d}
                className={cn(
                  "flex flex-col gap-2 border-b border-l border-hairline px-3 py-2.5",
                  d === nav.today ? "bg-primary-soft" : "bg-surface-2",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      nav.setSelected(d);
                      nav.setView("day");
                    }}
                    className={cn(
                      "rounded-[8px] text-left text-sm font-semibold hover:underline",
                      d === nav.today ? "text-primary-text" : "text-ink",
                    )}
                    title={nav.view === "day" ? undefined : "Open this day"}
                  >
                    {weekday(d)}{" "}
                    <span className="num">{Number(d.slice(8))}</span>
                  </button>
                  {cap && <FreeBadge s={cap} />}
                </div>
                {cap && <BookedMeter s={cap} />}
              </div>
            );
          })}

          <div className="sticky left-0 bg-surface">
            {hours.map((h) => (
              <div
                key={h}
                className="num border-b border-line-soft pr-2 pt-1.5 text-right text-[11.5px] text-subtle"
                style={{ height: ROW }}
              >
                {String(h).padStart(2, "0")}:00
              </div>
            ))}
          </div>

          {days.map((d) => {
            const dayEvents = sessions.filter((s) => s.date === d);
            const byWindow = new Map<string, CalendarSession[]>();
            for (const s of dayEvents)
              byWindow.set(s.windowId, [
                ...(byWindow.get(s.windowId) ?? []),
                s,
              ]);
            return (
              <div
                key={d}
                className={cn(
                  "relative border-l border-hairline",
                  d === nav.today && "bg-primary-soft/40",
                )}
              >
                {hours.map((h) => (
                  <div
                    key={h}
                    className="border-b border-line-soft"
                    style={{ height: ROW }}
                  />
                ))}
                {[...byWindow.entries()].map(([windowId, list]) => {
                  const w = windowById(windowId);
                  if (!w) return null;
                  const top =
                    ((toMin(w.start) - FIRST_HOUR * 60) / 60) * ROW + 2;
                  const height =
                    ((toMin(w.end) - toMin(w.start)) / 60) * ROW - 4;
                  const shown =
                    list.length > max ? list.slice(0, max - 1) : list;
                  const more = list.length - shown.length;
                  return (
                    <div
                      key={windowId}
                      className="absolute inset-x-1 flex gap-1"
                      style={{ top, height }}
                    >
                      {shown.map((s) => (
                        <div key={s.id} className="min-w-0 flex-1">
                          <EventBlock
                            session={s}
                            onOpen={onOpen}
                            compact={shown.length + (more ? 1 : 0) > 2}
                          />
                        </div>
                      ))}
                      {more > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            nav.setSelected(d);
                            if (nav.view === "day") nav.setLayout("list");
                            else nav.setView("day");
                          }}
                          className="grid w-11 shrink-0 place-items-center rounded-[10px] bg-deep text-[12px] font-semibold text-white hover:bg-deep/90"
                          title={`${more} more at ${fmtTime(w.start)}`}
                        >
                          +{more}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <ScheduleLegend sessions={sessions} capacity={!!summary} />
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Month grid                                                                */
/* ------------------------------------------------------------------------ */

export function MonthGrid({
  nav,
  sessions,
  onOpen,
  summary,
}: {
  nav: ScheduleNav;
  sessions: CalendarSession[];
  onOpen: (s: CalendarSession) => void;
  /** Operations only: capacity for the day, from the API. */
  summary?: (d: ISODate) => DaySummary;
}) {
  const MAX = 3;
  return (
    <section className="overflow-hidden rounded-card border border-line-soft bg-surface shadow-card">
      <div className="overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-5 border-b border-hairline bg-surface-2">
            {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map(
              (d) => (
                <div
                  key={d}
                  className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle"
                >
                  <span className="hidden lg:inline">{d}</span>
                  <span className="lg:hidden">{d.slice(0, 3)}</span>
                </div>
              ),
            )}
          </div>
          {nav.weeks.map((week) => (
            <div
              key={week[0]}
              className="grid grid-cols-5 border-b border-line-soft last:border-b-0"
            >
              {week.map((d) => {
                const list = sessions.filter((x) => x.date === d).sort(byTime);
                const inMonth = Number(d.slice(5, 7)) - 1 === nav.month;
                const isToday = d === nav.today;
                const isSelected = d === nav.selected;
                const cap = inMonth ? summary?.(d) : undefined;
                return (
                  <div
                    key={d}
                    role="button"
                    tabIndex={inMonth ? 0 : -1}
                    aria-pressed={isSelected}
                    aria-label={`${fmtLong(d)}: ${list.length} ${list.length === 1 ? "visit" : "visits"}`}
                    onClick={() => nav.setSelected(d)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        nav.setSelected(d);
                      }
                    }}
                    className={cn(
                      "group relative flex min-h-[132px] flex-col gap-2 border-l border-line-soft p-2.5 outline-none transition-colors first:border-l-0 focus-visible:ring-[0.2rem] focus-visible:ring-inset focus-visible:ring-primary/25",
                      inMonth
                        ? "bg-surface hover:bg-surface-2/60"
                        : "bg-surface-2/50 text-subtle",
                      isSelected &&
                        "bg-primary-soft/40 shadow-[inset_0_0_0_2px_var(--color-primary)] hover:bg-primary-soft/50",
                    )}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <span
                          className={cn(
                            "num grid size-7 place-items-center rounded-full text-[13px] font-semibold",
                            isToday
                              ? "bg-primary text-white"
                              : inMonth
                                ? "text-ink"
                                : "text-subtle/60",
                          )}
                        >
                          {Number(d.slice(8))}
                        </span>
                        {inMonth && (
                          <Tooltip content="Open day view">
                            <button
                              type="button"
                              aria-label={`Open ${fmtLong(d)} in day view`}
                              onClick={(e) => {
                                e.stopPropagation();
                                nav.setSelected(d);
                                nav.setView("day");
                              }}
                              className="grid size-6 place-items-center rounded-[7px] text-subtle opacity-0 transition hover:bg-surface hover:text-primary-text focus-visible:opacity-100 group-hover:opacity-100"
                            >
                              <Maximize2 className="size-3.5" aria-hidden />
                            </button>
                          </Tooltip>
                        )}
                      </div>
                      {cap && <FreeBadge s={cap} />}
                    </div>

                    {inMonth && (
                      <div className="flex min-w-0 flex-col gap-1">
                        {list.slice(0, MAX).map((x) => (
                          <button
                            key={x.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpen(x);
                            }}
                            className={cn(
                              "flex min-w-0 items-center gap-1.5 rounded-[8px] border-l-[3px] px-2 py-1 text-left text-[12px] leading-tight transition hover:brightness-[0.97]",
                              EVENT_TONE[toneOf(x)],
                              x.status === "requested" &&
                                "border border-dashed border-l-[3px]",
                            )}
                            title={`${x.patientName} · ${sessionTime(x)} · ${stepText(x)}`}
                          >
                            <span className="num shrink-0 opacity-80">
                              {fmtTime(
                                windowById(x.windowId)?.start ?? "00:00",
                              )}
                            </span>
                            <span className="truncate font-semibold">
                              {x.patientName}
                            </span>
                            <WarningMark warnings={x.warnings} />
                          </button>
                        ))}
                        {list.length > MAX && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              nav.setSelected(d);
                              nav.setView("day");
                            }}
                            className="self-start rounded-[8px] px-2 py-0.5 text-[12px] font-semibold text-primary-text hover:bg-primary-soft"
                          >
                            +{list.length - MAX} more
                          </button>
                        )}
                      </div>
                    )}

                    {cap && <BookedMeter s={cap} className="mt-auto" />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <ScheduleLegend sessions={sessions} capacity={!!summary} />
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* List view                                                                 */
/* ------------------------------------------------------------------------ */

export function SessionList({
  sessions,
  onOpen,
  showPractice = true,
}: {
  sessions: CalendarSession[];
  onOpen: (s: CalendarSession) => void;
  showPractice?: boolean;
}) {
  const catalog = useCatalog();
  const rows = [...sessions].sort(byTime);
  if (!rows.length)
    return (
      <section className="rounded-card border border-line-soft bg-surface shadow-card">
        <EmptyState
          compact
          icon={CalendarX}
          title="No appointments"
          body="Nothing is booked in the dates shown, or nothing matches the search and filters."
        />
      </section>
    );
  return (
    <section className="overflow-hidden rounded-card border border-line-soft bg-surface p-2 shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] border-separate border-spacing-0 text-[13px] text-muted">
          <thead>
            <tr>
              {[
                "Patient",
                "Date & time",
                ...(showPractice ? ["Practice"] : []),
                "Location",
                "Technician",
                "Tests",
                "Status",
                "",
              ].map((h, i, all) => (
                <th
                  key={h || "actions"}
                  className={cn(
                    "h-10 bg-surface-2 px-3 text-left text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle whitespace-nowrap",
                    i === 0 && "rounded-l-[10px]",
                    i === all.length - 1 && "rounded-r-[10px]",
                  )}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr
                key={s.id}
                onClick={() => onOpen(s)}
                className="cursor-pointer transition-colors hover:bg-surface-2 [&>td]:border-b [&>td]:border-line-soft last:[&>td]:border-b-0"
              >
                <td className="px-3 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={s.patientName} />
                    <div className="min-w-0">
                      <b className="block truncate font-semibold text-ink">
                        {s.patientName}
                      </b>
                      <span className="num text-[12px] text-subtle">
                        {s.orderNumber}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <b className="block font-semibold text-ink">
                    {weekday(s.date)} {fmtLong(s.date)}
                  </b>
                  <span className="num text-[12px] text-subtle">
                    {sessionTime(s)}
                  </span>
                </td>
                {showPractice && (
                  <td className="px-3 py-3">{s.practiceName}</td>
                )}
                <td className="px-3 py-3">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-subtle" aria-hidden />
                    {catalog.location(s.locationId)?.name ?? "Location"}
                  </span>
                </td>
                <td className="px-3 py-3">
                  {catalog.technician(s.technicianId ?? undefined)?.name ?? (
                    <span className="text-subtle">Not assigned</span>
                  )}
                </td>
                <td className="num px-3 py-3">{s.testCount}</td>
                <td className="px-3 py-3">
                  <StatusPill session={s} />
                  {/* The next step's buttons open their own screen, not the popup. */}
                  <div
                    className="mt-1.5 max-w-72"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <NextStepSummary
                      orderId={s.orderId}
                      nextStep={s.nextStep}
                      warnings={s.warnings}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Appointment details popup                                                 */
/* ------------------------------------------------------------------------ */

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <dt className="text-[13px] text-subtle">{label}</dt>
      <dd className="text-right text-[13px] font-semibold text-ink">
        {children}
      </dd>
    </div>
  );
}

export function SessionDialog({
  session,
  onClose,
  showCall,
}: {
  session: CalendarSession | null;
  onClose: () => void;
  /** Operations see whether the patient call is done. */
  showCall?: boolean;
}) {
  const catalog = useCatalog();
  const s = session;
  const location = s ? catalog.location(s.locationId) : undefined;
  const technician = s
    ? catalog.technician(s.technicianId ?? undefined)
    : undefined;
  return (
    <Dialog open={!!s} onOpenChange={(open) => !open && onClose()}>
      {s && (
        <DialogContent
          title={
            <span className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-primary-text">
                <CalendarDays className="size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block truncate">
                  Appointment · {s.orderNumber}
                </span>
                <span className="block text-[13px] font-normal text-subtle">
                  {weekday(s.date)} {fmtLong(s.date)}, {sessionTime(s)}
                </span>
              </span>
            </span>
          }
          footer={
            <Button
              onClick={() => {
                onClose();
                navigateTo(`order-${s.orderId}`);
              }}
            >
              <ClipboardList /> Open order
            </Button>
          }
        >
          <div className="flex items-center gap-3 border-b border-line-soft pb-4">
            <Avatar name={s.patientName} className="size-11" />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-ink">
                {s.patientName}
              </p>
              <p className="truncate text-[13px] text-subtle">
                {s.practiceName}
              </p>
            </div>
          </div>
          {(s.nextStep || s.warnings?.length) && (
            <div className="border-b border-line-soft py-3">
              <NextStepSummary
                orderId={s.orderId}
                nextStep={s.nextStep}
                warnings={s.warnings}
              />
            </div>
          )}
          <dl className="divide-y divide-line-soft pt-1">
            <Row label="Appointment">{APPOINTMENT_LABEL[s.status]}</Row>
            <Row label="Order status">
              <StatusPill session={s} />
            </Row>
            <Row label="Location">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5 text-subtle" aria-hidden />
                {location?.name ?? "Location"}
              </span>
            </Row>
            {location && (
              <Row label="Address">
                <span className="font-normal text-muted">
                  {location.address.line1}, {location.address.city}
                </span>
              </Row>
            )}
            <Row label="Technician">
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="size-3.5 text-subtle" aria-hidden />
                {technician?.name ?? "Not assigned yet"}
              </span>
            </Row>
            <Row label="Tests">
              {s.testCount} {s.testCount === 1 ? "test" : "tests"}
            </Row>
            {showCall && (
              <Row label="Patient call">
                {s.patientCallConfirmed ? (
                  <Pill tone="emerald">Confirmed</Pill>
                ) : (
                  <Pill tone="amber">Not yet</Pill>
                )}
              </Row>
            )}
          </dl>
        </DialogContent>
      )}
    </Dialog>
  );
}
