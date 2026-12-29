"use client";

import * as React from "react";
import { CalendarX, Plus } from "lucide-react";
import { navigateTo } from "@/context/Router";
import type { CalendarSession, ISODate } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { FilterSelect, SearchInput } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useCalendar, useCapacity } from "@/lib/schedule-api";
import { fmtLong, fmtTime } from "@/lib/dates";
import { todayAt } from "@/lib/deadlines";
import { cn } from "@/lib/utils";
import { summarizeDay, type DaySummary } from "./scheduleData";
import { needsYou } from "@/lib/next-step";
import {
  MonthGrid,
  ScheduleToolbar,
  SessionDialog,
  SessionList,
  StatTiles,
  TimeGrid,
  useScheduleNav,
  type ScheduleNav,
} from "./ScheduleViews";

export function Schedule() {
  const { role } = useAuth();
  if (role === "technician") return <TechSchedule />;
  if (role === "clinic") return <ClinicSchedule />;
  return <OpsSchedule />;
}

/** The date at the company's locations, not in UTC. */
const useToday = () => todayAt(useCatalog().reference?.diagoneLocations ?? []);

/** Sessions that still count on the calendar: a cancelled appointment does not. */
const activeSessions = (sessions: CalendarSession[]) =>
  sessions.filter((s) => s.status !== "cancelled");

const matches = (q: string) => {
  const text = q.trim().toLowerCase();
  return (s: CalendarSession) =>
    !text ||
    s.patientName.toLowerCase().includes(text) ||
    s.orderNumber.toLowerCase().includes(text);
};

/* ------------------------------------------------------------------------ */
/* The frame every role shares                                               */
/* ------------------------------------------------------------------------ */

function ScheduleFrame({
  nav,
  sessions,
  loading,
  error,
  onRetry,
  stats,
  filters,
  filtersActive,
  onClearFilters,
  actions,
  summary,
  side,
  showPractice,
  showCall,
}: {
  nav: ScheduleNav;
  sessions: CalendarSession[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  stats: { label: string; value: number; unit: string }[];
  /** Filter dropdowns, in the row above the calendar as on other pages. */
  filters?: React.ReactNode;
  filtersActive?: boolean;
  onClearFilters?: () => void;
  actions?: React.ReactNode;
  summary?: (d: ISODate) => DaySummary;
  /** Right-hand column (operations: open sessions for the selected day). */
  side?: React.ReactNode;
  showPractice?: boolean;
  showCall?: boolean;
}) {
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState<CalendarSession | null>(null);
  const shown = sessions.filter(matches(query));
  const searching = query.trim().length > 0;

  const main = error ? (
    <ErrorState message={error} onRetry={onRetry} />
  ) : loading ? (
    <LoadingState />
  ) : nav.layout === "list" ? (
    <SessionList
      sessions={shown}
      onOpen={setOpen}
      showPractice={showPractice}
    />
  ) : nav.view === "month" ? (
    <MonthGrid nav={nav} sessions={shown} onOpen={setOpen} summary={summary} />
  ) : (
    <TimeGrid nav={nav} sessions={shown} onOpen={setOpen} summary={summary} />
  );

  return (
    <div>
      <PageHeader
        title="Schedule"
        crumbs={[{ label: "Schedule" }]}
        actions={actions}
      />
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search patient or order"
            className="w-64"
          />
          {filters}
          {(filtersActive || searching) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                onClearFilters?.();
              }}
            >
              Clear filters
            </Button>
          )}
          <span className="num ml-auto text-[12px] text-subtle">
            {shown.length} {shown.length === 1 ? "appointment" : "appointments"}{" "}
            in view
          </span>
        </div>

        <div
          className={cn(
            "grid items-start gap-5",
            side && "xl:grid-cols-[minmax(0,1fr)_340px]",
          )}
        >
          <div className="min-w-0 space-y-5">
            <section className="space-y-4 rounded-card border border-line-soft bg-surface p-5 shadow-card">
              <ScheduleToolbar nav={nav} />
              <StatTiles items={stats} />
            </section>
            {main}
          </div>
          {side && !error && !loading && (
            <aside className="min-w-0 xl:sticky xl:top-[92px]">{side}</aside>
          )}
        </div>
      </PageBody>
      <SessionDialog
        session={open}
        onClose={() => setOpen(null)}
        showCall={showCall}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Operations: calendar plus open sessions from the API's capacity           */
/* ------------------------------------------------------------------------ */

const LOCATION_COLORS = [
  "var(--color-chart-cyan)",
  "var(--color-chart-green)",
  "var(--color-chart-orange)",
  "var(--color-chart-violet)",
  "var(--color-chart-blue)",
];

function OpsSchedule() {
  const catalog = useCatalog();
  const today = useToday();
  const nav = useScheduleNav(today);
  const capacity = useCapacity(nav.range);
  const calendar = useCalendar(nav.range);
  const [loc, setLoc] = React.useState("all");
  const [state, setState] = React.useState("all");
  const [practice, setPractice] = React.useState("all");

  const locations = catalog.reference?.diagoneLocations ?? [];
  const states = [...new Set(locations.map((l) => l.address.state))].sort();
  const locationIds = new Set(
    locations
      .filter(
        (l) =>
          (loc === "all" || l.id === loc) &&
          (state === "all" || l.address.state === state),
      )
      .map((l) => l.id),
  );
  const sessions = activeSessions(calendar.sessions).filter(
    (s) =>
      (practice === "all" || s.practiceId === practice) &&
      locationIds.has(s.locationId),
  );
  const capacityOn = new Map(capacity.days.map((d) => [d.date, d]));
  const summary = (d: ISODate) =>
    summarizeDay(d, capacityOn.get(d), sessions, locationIds);
  const shownDays = nav.view === "day" ? [nav.selected] : nav.days;
  const open = shownDays.reduce((n, d) => n + summary(d).open, 0);

  return (
    <ScheduleFrame
      nav={nav}
      sessions={sessions}
      loading={capacity.status === "loading" || calendar.status === "loading"}
      error={capacity.error ?? calendar.error ?? null}
      onRetry={() => {
        capacity.reload();
        calendar.reload();
      }}
      summary={summary}
      showPractice
      showCall
      stats={[
        { label: "Appointments", value: sessions.length, unit: "booked" },
        {
          label: "Need attention",
          value: sessions.filter(needsYou).length,
          unit: "orders",
        },
        { label: "Open sessions", value: open, unit: "free" },
        {
          label: "Tests",
          value: sessions.reduce((n, s) => n + s.testCount, 0),
          unit: "to run",
        },
      ]}
      filtersActive={loc !== "all" || state !== "all" || practice !== "all"}
      onClearFilters={() => {
        setLoc("all");
        setState("all");
        setPractice("all");
      }}
      filters={
        <>
          <FilterSelect
            label="Practice"
            value={practice}
            onChange={setPractice}
            options={[
              { value: "all", label: "All" },
              ...catalog.practices
                .filter((p) => p.status === "active")
                .map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
          <FilterSelect
            label="Location"
            value={loc}
            onChange={setLoc}
            options={[
              { value: "all", label: "All" },
              ...locations.map((l) => ({ value: l.id, label: l.name })),
            ]}
          />
          <FilterSelect
            label="State"
            value={state}
            onChange={setState}
            options={[
              { value: "all", label: "All" },
              ...states.map((st) => ({ value: st, label: st })),
            ]}
          />
        </>
      }
      side={<OpenSessions day={summary(nav.selected)} />}
    />
  );
}

/** Free sessions at each location on the selected day, from the API's capacity. */
function OpenSessions({ day }: { day: DaySummary }) {
  const catalog = useCatalog();
  return (
    <section className="rounded-card border border-line-soft bg-surface shadow-card">
      <div className="border-b border-line-soft px-5 pb-4 pt-[1.1rem]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-sans text-base font-semibold text-ink">
            Open sessions
          </h3>
          {day.closed && <Pill tone="amber">Closed day</Pill>}
        </div>
        <p className="text-[12.5px] text-subtle">{fmtLong(day.date)}</p>
        {!day.closed && day.locations.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "Free", value: day.open },
              { label: "Taken", value: day.booked },
              { label: "Locations", value: day.locations.length },
            ].map((t) => (
              <div
                key={t.label}
                className="rounded-[12px] bg-surface-2 px-3 py-2"
              >
                <span className="block text-[11px] text-subtle">{t.label}</span>
                <b className="num font-display text-lg font-bold text-ink">
                  {t.value}
                </b>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="space-y-3 p-4">
        {day.closed && day.locations.length > 0 && (
          <p className="rounded-ctl-sm bg-warn-soft px-3 py-2 text-[12.5px] text-warn-text">
            This day was closed after visits were booked. They still stand
            unless you move or cancel them. No new visits can be booked.
          </p>
        )}
        {day.locations.length === 0 ? (
          <EmptyState
            compact
            icon={CalendarX}
            title="No sessions this day"
            body="It is a weekend, a holiday or a closed day, or no location matches the filters."
          />
        ) : (
          day.locations.map((ld, i) => {
            const loc = catalog.location(ld.locationId);
            const color = LOCATION_COLORS[i % LOCATION_COLORS.length];
            return (
              <div
                key={ld.locationId}
                className="rounded-[14px] border border-line-soft p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 h-9 w-1 shrink-0 rounded"
                    style={{ background: color }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {loc?.name ?? "Location"}
                    </p>
                    {loc && (
                      <a
                        href={`https://maps.google.com/?q=${encodeURIComponent(loc.address.line1 + " " + loc.address.city)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate text-[12px] text-primary-text hover:underline"
                      >
                        {loc.address.line1}, {loc.address.city} · Directions
                      </a>
                    )}
                  </div>
                  <span className="num shrink-0 text-[12px] text-subtle">
                    {ld.sessions.length}{" "}
                    {ld.sessions.length === 1 ? "visit" : "visits"}
                  </span>
                </div>
                {!day.closed && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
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
                              "num inline-flex items-center gap-1.5 rounded-ctl-sm border px-2.5 py-1 text-[12px] font-medium",
                              full
                                ? "border-hairline bg-surface-2 text-subtle line-through"
                                : "border-dashed",
                            )}
                            style={
                              full ? undefined : { borderColor: color, color }
                            }
                          >
                            {fmtTime(w.start)}
                            {!full && (
                              <span className="rounded-[6px] bg-surface-2 px-1.5 text-[11px] font-semibold text-ink">
                                {w.free}
                              </span>
                            )}
                          </span>
                        </Tooltip>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Clinic: the practice's own appointments                                   */
/* ------------------------------------------------------------------------ */

function ClinicSchedule() {
  const today = useToday();
  const nav = useScheduleNav(today, "month");
  // The API returns only this practice's sessions.
  const calendar = useCalendar(nav.range);
  const sessions = activeSessions(calendar.sessions);
  return (
    <ScheduleFrame
      nav={nav}
      sessions={sessions}
      loading={calendar.status === "loading"}
      error={calendar.error ?? null}
      onRetry={calendar.reload}
      showPractice={false}
      actions={
        <Button onClick={() => navigateTo("new-order")}>
          <Plus /> Create patient order
        </Button>
      }
      stats={[
        { label: "Appointments", value: sessions.length, unit: "in view" },
        {
          label: "Booked",
          value: sessions.filter((s) => s.status !== "requested").length,
          unit: "confirmed",
        },
        {
          label: "Requested",
          value: sessions.filter((s) => s.status === "requested").length,
          unit: "waiting",
        },
        {
          label: "Patients",
          value: new Set(sessions.map((s) => s.patientId)).size,
          unit: "people",
        },
      ]}
    />
  );
}

/* ------------------------------------------------------------------------ */
/* Technician: their own sessions                                            */
/* ------------------------------------------------------------------------ */

function TechSchedule() {
  const today = useToday();
  const nav = useScheduleNav(today);
  const [practice, setPractice] = React.useState("all");
  // The API returns only this technician's own sessions.
  const calendar = useCalendar(nav.range);
  const all = activeSessions(calendar.sessions);
  const practices = [
    ...new Map(all.map((s) => [s.practiceId, s.practiceName])).entries(),
  ];
  const mine = all.filter(
    (s) => practice === "all" || s.practiceId === practice,
  );
  return (
    <ScheduleFrame
      nav={nav}
      sessions={mine}
      loading={calendar.status === "loading"}
      error={calendar.error ?? null}
      onRetry={calendar.reload}
      showPractice
      stats={[
        { label: "Visits", value: mine.length, unit: "in view" },
        {
          label: "Patients",
          value: new Set(mine.map((s) => s.patientId)).size,
          unit: "people",
        },
        {
          label: "Tests",
          value: mine.reduce((n, s) => n + s.testCount, 0),
          unit: "to run",
        },
        {
          label: "Practices",
          value: new Set(mine.map((s) => s.practiceId)).size,
          unit: "clinics",
        },
      ]}
      filtersActive={practice !== "all"}
      onClearFilters={() => setPractice("all")}
      filters={
        <FilterSelect
          label="Practice"
          value={practice}
          onChange={setPractice}
          options={[
            { value: "all", label: "All" },
            ...practices.map(([id, name]) => ({ value: id, label: name })),
          ]}
        />
      }
    />
  );
}
