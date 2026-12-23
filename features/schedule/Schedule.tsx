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
  Plus,
  Upload,
  User,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { toast } from "sonner";
import type { ISODate, Order } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field, FilterSelect, SearchInput } from "@/components/shared/Form";
import { OrderStatusPill, Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { BulkUploadDialog } from "@/features/practices/forms";
import { diagoneLocations, technicians } from "@/mockData";
import { useLookups } from "@/lib/lookups";
import { patientName, scopeOrders } from "@/lib/selectors";
import { TIME_WINDOWS, windowById } from "@/lib/scheduling";
import { addDays, DEMO_TODAY, fmtLong, fmtTime } from "@/lib/dates";
import { cn, uid } from "@/lib/utils";
import {
  ALL_LOCATION_IDS,
  makeOccupancy,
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

type View = "month" | "week" | "day";

function useMonthNav(initial: ISODate) {
  const [cursor, setCursor] = React.useState(initial);
  const y = Number(cursor.slice(0, 4));
  const m = Number(cursor.slice(5, 7)) - 1;
  const shiftMonth = (n: number) => {
    const d = new Date(Date.UTC(y, m + n, 1));
    setCursor(d.toISOString().slice(0, 10));
  };
  return { cursor, setCursor, y, m, shiftMonth };
}

/* ------------------------------------------------------------------------ */
/* Operations: utilisation calendar with open and scheduled slot detail      */
/* ------------------------------------------------------------------------ */

function OpsSchedule() {
  const data = useData();
  const L = useLookups();
  const [view, setView] = React.useState<View>("month");
  const nav = useMonthNav(DEMO_TODAY);
  const [selected, setSelected] = React.useState<ISODate>("2026-12-18");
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
  const [slotOpen, setSlotOpen] = React.useState(false);
  const [bulk, setBulk] = React.useState(false);

  const occ = React.useMemo(() => makeOccupancy(data.orders), [data.orders]);
  const locationIds = ALL_LOCATION_IDS.filter(
    (id) =>
      (applied.loc === "all" || id === applied.loc) &&
      (applied.state === "all" ||
        diagoneLocations.find((l) => l.id === id)!.address.state ===
          applied.state),
  );
  const orders =
    applied.practice === "all"
      ? data.orders
      : data.orders.filter((o) => o.practiceId === applied.practice);
  const summary = React.useCallback(
    (d: ISODate) => summarizeDay(d, orders, data.slotConfigs, occ, locationIds),
    [orders, data.slotConfigs, occ, locationIds],
  );

  const weeks =
    view === "month"
      ? monthWeeks(nav.y, nav.m)
      : view === "week"
        ? [weekOf(selected)]
        : [];
  const day = summary(selected);

  const shift = (n: number) => {
    if (view === "month") nav.shiftMonth(n);
    else {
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
    if (!q.trim()) return;
    const hit = data.orders.find(
      (o) =>
        o.appointment &&
        (o.orderNumber.toLowerCase().includes(q.toLowerCase()) ||
          patientName(L.patientOf(o)).toLowerCase().includes(q.toLowerCase())),
    );
    if (!hit) return toast.error("No appointment found", { description: q });
    setSelected(hit.appointment!.date);
    nav.setCursor(hit.appointment!.date);
    setMode("scheduled");
    toast.info(`${hit.id} on ${fmtLong(hit.appointment!.date)}`);
  };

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
            ...data.practices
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
            ...diagoneLocations.map((l) => ({
              value: l.id,
              label: l.name.replace("Diagone ", ""),
            })),
          ]}
        />
        <FilterSelect
          label="State"
          value={stateFilter}
          onChange={setStateFilter}
          options={[
            { value: "all", label: "All" },
            { value: "TX", label: "Texas" },
            { value: "OK", label: "Oklahoma" },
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
              setSelected(DEMO_TODAY);
              nav.setCursor(DEMO_TODAY);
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
          <Button onClick={() => setSlotOpen(true)}>
            <Plus /> Create slot
          </Button>
        </div>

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
                      inMonth={
                        view !== "month" || Number(d.slice(5, 7)) - 1 === nav.m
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
            <span>{day.locations.length} location</span>
            <span className="text-hairline">|</span>
            <span>{day.open} open</span>
            <span className="text-hairline">|</span>
            <span>{day.appointments} appointments</span>
            <span className="text-hairline">|</span>
            <span>
              {day.booked} of {day.total} slot utilized
            </span>
            <div className="ml-auto flex items-center gap-2">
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
              {day.locations.length === 0 && (
                <EmptyState
                  compact
                  icon={CalendarX}
                  title="No open slots this day"
                  body="No times are published for this date."
                />
              )}
              {day.locations.map((ld, i) => {
                const loc = diagoneLocations.find(
                  (l) => l.id === ld.locationId,
                )!;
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
                          {loc.name}
                        </p>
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
                      </div>
                    </div>
                    {mode === "open" ? (
                      <div className="flex flex-wrap gap-2">
                        {ld.windows.map((w) => {
                          const tw = windowById(w.windowId)!;
                          const full = w.free === 0;
                          return (
                            <Tooltip
                              key={w.windowId}
                              content={
                                full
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
                                {fmtTime(tw.start)
                                  .toLowerCase()
                                  .replace(" ", "")}
                                {!full && (
                                  <span className="rounded bg-slate-100 px-1 text-[10.5px] text-ink no-underline">
                                    {w.free}
                                  </span>
                                )}
                                {w.isNew && (
                                  <Pill
                                    tone="emerald"
                                    dot={false}
                                    className="no-underline"
                                  >
                                    New
                                  </Pill>
                                )}
                              </span>
                            </Tooltip>
                          );
                        })}
                      </div>
                    ) : (
                      <ScheduledList orders={ld.orders} />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </PageBody>
      <GenerateSlotDialog
        open={slotOpen}
        onOpenChange={setSlotOpen}
        onBulk={() => setBulk(true)}
      />
      <BulkUploadDialog what="open slots" open={bulk} onOpenChange={setBulk} />
    </div>
  );
}

function ScheduledList({ orders }: { orders: Order[] }) {
  const L = useLookups();
  if (!orders.length)
    return (
      <p className="text-[12px] text-subtle">
        No portal appointments. Other sessions are booked by phone and fax
        referrals.
      </p>
    );
  return (
    <ul className="flex flex-1 flex-wrap gap-x-6 gap-y-2">
      {[...orders]
        .sort((a, b) =>
          a.appointment!.windowId.localeCompare(b.appointment!.windowId),
        )
        .map((o) => (
          <li key={o.id} className="flex items-center gap-2 text-[12.5px]">
            <span className="num text-subtle">
              {fmtTime(windowById(o.appointment!.windowId)!.start)}
            </span>
            <RouteLink
              to={`order-${o.id}`}
              className="font-medium hover:text-primary hover:underline"
            >
              {patientName(L.patientOf(o))}
            </RouteLink>
            <OrderStatusPill order={o} />
          </li>
        ))}
    </ul>
  );
}

function DayCell({
  s,
  inMonth,
  active,
  onClick,
  tall,
}: {
  s: DaySummary;
  inMonth: boolean;
  active: boolean;
  onClick: () => void;
  tall?: boolean;
}) {
  const pct = s.total ? Math.round((s.booked / s.total) * 100) : 0;
  const today = s.date === DEMO_TODAY;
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
      aria-label={`${fmtLong(s.date)}: ${s.open} open, ${s.appointments} appointments`}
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
          <span className="num rounded-full bg-accent px-1.5 text-[10.5px] font-semibold text-white">
            {s.issues}
          </span>
        )}
      </div>
      {s.total > 0 ? (
        <>
          <div className="space-y-0.5 text-[11px] text-muted">
            <p className="flex items-center gap-1">
              <MapPin className="size-3" /> {s.locations.length} locations
            </p>
            <p className="flex items-center gap-1">
              <CalendarDays className="size-3" /> {s.open} open
            </p>
            <p className="flex items-center gap-1">
              <User className="size-3" /> {s.appointments}{" "}
              {s.appointments === 1 ? "appt" : "appts"}
            </p>
          </div>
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
        </>
      ) : (
        <p className="text-[11px] text-slate-400">Closed</p>
      )}
    </button>
  );
}

/* ------------------------------------------------------------------------ */

const SLOT_RANGES = TIME_WINDOWS.map((w) => ({
  value: w.id,
  label: `${fmtTime(w.start)} - ${fmtTime(w.end)}`,
}));

function GenerateSlotDialog({
  open,
  onOpenChange,
  onBulk,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onBulk: () => void;
}) {
  const data = useData();
  const [loc, setLoc] = React.useState("dl_austin_s");
  const [occurrence, setOccurrence] = React.useState<
    "Weekly" | "Monthly" | "Daily"
  >("Weekly");
  const [start, setStart] = React.useState("2027-01-04");
  const [end, setEnd] = React.useState("2027-03-31");
  const [slots, setSlots] = React.useState<string[]>([
    "w1",
    "w2",
    "w3",
    "w4",
    "w5",
  ]);
  const [tried, setTried] = React.useState(false);
  const errors = {
    start: !start
      ? "Pick a start date."
      : start < DEMO_TODAY
        ? "Start date can't be in the past."
        : null,
    end: !end
      ? "Pick an end date."
      : end <= start
        ? "End date must be after the start date."
        : null,
    slots:
      slots.filter((s) => s !== "off").length === 0
        ? "Turn on at least one time slot."
        : null,
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Generate open slot"
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setTried(true);
                if (Object.values(errors).some(Boolean)) return;
                const windows = Array.from(
                  new Set(slots.filter((s) => s !== "off")),
                );
                data.addSlotConfig({
                  id: uid("sc"),
                  locationId: loc,
                  occurrence,
                  startDate: start,
                  endDate: end,
                  windows,
                  createdAt: "2026-12-15T09:30:00",
                });
                toast.success("Open slots generated", {
                  description: `${diagoneLocations.find((l) => l.id === loc)?.name}: ${windows.length} slots a day from ${fmtLong(start)}.`,
                });
                onOpenChange(false);
                setTried(false);
              }}
            >
              Schedule appointment
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold">
              Location Schedule Information
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                onBulk();
              }}
            >
              <Upload className="!size-3.5" /> Bulk setup (csv)
            </Button>
          </div>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-subtle">
              Location information
            </legend>
            <Field label="Location">
              <Select value={loc} onValueChange={setLoc}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {diagoneLocations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <p className="text-[11.5px] text-subtle">
              {technicians.filter((t) => t.locationId === loc).length}{" "}
              technicians work here. Each slot can take one patient per free
              technician.
            </p>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-subtle">
              Slot information
            </legend>
            <Field label="Occurrence">
              <Select
                value={occurrence}
                onValueChange={(v) => setOccurrence(v as typeof occurrence)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Daily", "Weekly", "Monthly"].map((o) => (
                    <SelectItem key={o} value={o}>
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start date" error={tried ? errors.start : null}>
                <Input
                  type="date"
                  value={start}
                  min={DEMO_TODAY}
                  onChange={(e) => setStart(e.target.value)}
                />
              </Field>
              <Field label="End date" error={tried ? errors.end : null}>
                <Input
                  type="date"
                  value={end}
                  min={start}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {slots.map((s, i) => (
                <Field key={i} label={`Time Slot ${i + 1}`}>
                  <Select
                    value={s}
                    onValueChange={(v) =>
                      setSlots(slots.map((x, j) => (j === i ? v : x)))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SLOT_RANGES.map((r) => (
                        <SelectItem key={r.value} value={r.value}>
                          {r.label}
                        </SelectItem>
                      ))}
                      <SelectItem value="off">Off</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              ))}
            </div>
            {tried && errors.slots && (
              <p className="text-[12px] text-rose-600">{errors.slots}</p>
            )}
          </fieldset>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------ */
/* Clinic: month calendar of the practice's appointments                      */
/* ------------------------------------------------------------------------ */

function ClinicSchedule() {
  const { role, def } = useAuth();
  const data = useData();
  const L = useLookups();
  const nav = useMonthNav(DEMO_TODAY);
  const mine = scopeOrders(data.orders, role, def).filter(
    (o) => o.appointment && !["cancelled", "draft"].includes(o.status),
  );
  const weeks = monthWeeks(nav.y, nav.m);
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
                const appts = mine
                  .filter((o) => o.appointment!.date === d)
                  .sort((a, b) =>
                    a.appointment!.windowId.localeCompare(
                      b.appointment!.windowId,
                    ),
                  );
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
                        d === DEMO_TODAY && "bg-primary text-white",
                        !inMonth && "text-slate-400",
                      )}
                    >
                      {Number(d.slice(8))}
                    </span>
                    {appts.map((o) => {
                      const booked = o.appointment!.status !== "requested";
                      return (
                        <RouteLink
                          key={o.id}
                          to={`order-${o.id}`}
                          className="flex items-center gap-1.5 rounded px-1 py-0.5 text-[11.5px] hover:bg-slate-50"
                        >
                          <span
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              booked ? "bg-primary" : "border border-primary",
                            )}
                          />
                          <span className="num text-subtle">
                            {fmtTime(windowById(o.appointment!.windowId)!.start)
                              .toLowerCase()
                              .replace(" ", "")}
                          </span>
                          <span className="truncate font-medium">
                            {patientName(L.patientOf(o))}
                          </span>
                        </RouteLink>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      </PageBody>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Technician: week time grid                                                 */
/* ------------------------------------------------------------------------ */

const HOURS = Array.from({ length: 11 }, (_, i) => 7 + i); // 7am .. 5pm rows

function TechSchedule() {
  const { role, def } = useAuth();
  const data = useData();
  const L = useLookups();
  const [anchor, setAnchor] = React.useState(DEMO_TODAY);
  const [practice, setPractice] = React.useState("all");
  const week = weekOf(anchor);
  const mine = scopeOrders(data.orders, role, def).filter(
    (o) =>
      o.appointment &&
      week.includes(o.appointment.date) &&
      o.status !== "cancelled" &&
      (practice === "all" || o.practiceId === practice),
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
              ...data.practices
                .filter((p) => p.status === "active")
                .map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
          <FilterSelect
            label="Location"
            value="mine"
            onChange={() => undefined}
            options={[
              {
                value: "mine",
                label: L.location(def.persona.scopeId)?.name ?? "",
              },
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
              onClick={() => setAnchor(DEMO_TODAY)}
            >
              This week
            </Button>
          </div>
        </div>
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
                  d === DEMO_TODAY && "text-primary",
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
                  .filter((o) => o.appointment!.date === d)
                  .map((o) => {
                    const w = windowById(o.appointment!.windowId)!;
                    const top = ((toMin(w.start) - 7 * 60) / 60) * ROW;
                    const height =
                      ((toMin(w.end) - toMin(w.start)) / 60) * ROW - 3;
                    const p = L.practice(o.practiceId);
                    return (
                      <RouteLink
                        key={o.id}
                        to={`order-${o.id}`}
                        className="absolute inset-x-1 overflow-hidden rounded border-l-4 px-2 py-1 text-[11px] shadow-xs hover:brightness-95"
                        style={{
                          top,
                          height,
                          borderColor: p?.color,
                          background: `${p?.color}1a`,
                        }}
                      >
                        <p className="truncate font-semibold">
                          {patientName(L.patientOf(o))}
                        </p>
                        <p className="truncate text-muted">{p?.name}</p>
                        <p className="num truncate text-subtle">
                          {fmtTime(w.start)} · {o.tests.length} tests
                        </p>
                      </RouteLink>
                    );
                  })}
              </div>
            ))}
          </div>
        </section>
      </PageBody>
    </div>
  );
}
