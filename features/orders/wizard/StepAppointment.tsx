"use client";

import * as React from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
} from "lucide-react";
import type { DiagoneLocation, ISODate } from "@/types/domain";
import type { DayAvailability, LocationSuggestions } from "@/lib/api-types";
import { fmtTime, todayISO } from "@/lib/dates";
import { todayIn } from "@/lib/deadlines";
import { noFreeTimeMessage } from "@/lib/no-free-time";
import { cn } from "@/lib/utils";
import { useCatalog } from "@/context/Catalog";
import { Banner } from "@/components/shared/Section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNoFreeTime, type Availability } from "../useAvailability";
import {
  Placeholder,
  SectionLabel,
  StepCard,
  longDate,
  tileClass,
} from "./WizardChrome";

interface Props {
  suggestions: LocationSuggestions["items"];
  suggestionsError: string | null;
  locationId: string;
  setLocationId: (v: string) => void;
  date: ISODate | "";
  setDate: (d: ISODate) => void;
  windowId: string;
  setWindowId: (v: string) => void;
  availability: Availability;
  testIds: string[];
}

const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const isOpen = (day?: DayAvailability) =>
  !!day && !day.tooSoon && day.windows.some((w) => w.available);

/**
 * Step 3: location, date and time. Every day and time shown comes from the API, which already
 * left out times with no free technician. Clinic staff are told a time is free or full, never how many are free.
 */
export function StepAppointment({
  suggestions,
  suggestionsError,
  locationId,
  setLocationId,
  date,
  setDate,
  windowId,
  setWindowId,
  availability,
  testIds,
}: Props) {
  const catalog = useCatalog();
  const hasTests = testIds.length > 0;
  const byDate = React.useMemo(
    () => new Map(availability.days.map((d) => [d.date, d])),
    [availability.days],
  );
  const openDates = React.useMemo(
    () => availability.days.filter(isOpen).map((d) => d.date),
    [availability.days],
  );
  const [month, setMonth] = React.useState((date || todayISO()).slice(0, 7));
  const nothingFree =
    hasTests &&
    !!locationId &&
    availability.status === "ready" &&
    openDates.length === 0;
  const why = useNoFreeTime(locationId, testIds, nothingFree);
  const loc =
    suggestions.find((s) => s.location.id === locationId)?.location ??
    catalog.location(locationId);
  // The list holds the nearest locations in the clinic's state. The chosen one, and the one offered
  // instead, are always in it, so the clinic can pick them.
  const extra = [loc, why.data?.suggestion].filter(
    (l, i, all) =>
      !!l &&
      all.findIndex((x) => x?.id === l.id) === i &&
      !suggestions.some((s) => s.location.id === l.id),
  ) as DiagoneLocation[];
  const today = loc ? todayIn(loc.timeZone) : todayISO();
  const lastMonth =
    availability.days.at(-1)?.date.slice(0, 7) ?? todayISO().slice(0, 7);
  const firstMonth = (availability.days[0]?.date ?? todayISO()).slice(0, 7);

  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1;
  const startDow = new Date(`${month}-01T12:00:00`).getDay();
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: (ISODate | null)[] = [
    ...Array(startDow).fill(null),
    ...Array.from(
      { length: daysInMonth },
      (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
  const shiftMonth = (n: number) =>
    setMonth(new Date(Date.UTC(y, m + n, 1)).toISOString().slice(0, 7));
  const pick = (d: ISODate) => {
    setDate(d);
    setMonth(d.slice(0, 7));
  };
  const prev = date
    ? [...openDates].reverse().find((d) => d < date)
    : undefined;
  const next = openDates.find((d) => (date ? d > date : true));
  const day = date ? byDate.get(date) : undefined;

  return (
    <div className="space-y-5">
      <StepCard
        icon={MapPin}
        title="Location"
        description="Nearest first. Distances are from the practice location."
        actions={
          suggestions.length + extra.length > 0 ? (
            <Badge tone="neutral">
              {suggestions.length + extra.length}{" "}
              {suggestions.length + extra.length === 1
                ? "location"
                : "locations"}
            </Badge>
          ) : undefined
        }
      >
        {suggestionsError && (
          <div className="mb-4">
            <Banner tone="danger" title="Locations could not be loaded">
              {suggestionsError}
            </Banner>
          </div>
        )}
        {suggestions.length + extra.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {suggestions.map((s, i) => {
              const on = s.location.id === locationId;
              return (
                <li key={s.location.id}>
                  <button
                    type="button"
                    onClick={() => setLocationId(s.location.id)}
                    className={cn(
                      tileClass(on),
                      "flex h-full items-start gap-3",
                    )}
                    aria-pressed={on}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-[11px]",
                        on
                          ? "bg-primary text-white"
                          : "bg-surface-2 text-subtle",
                      )}
                    >
                      <MapPin className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-semibold text-ink">
                          {s.location.name}
                        </span>
                        {i === 0 && <Badge tone="emerald">Nearest</Badge>}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-subtle">
                        {s.location.address.line1}, {s.location.address.city},{" "}
                        {s.location.address.state}
                      </span>
                      <span className="num mt-1 block text-[12px] font-medium text-muted">
                        {Math.round(s.miles)} mi away
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {extra.map((l) => {
              const on = l.id === locationId;
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => setLocationId(l.id)}
                    className={cn(
                      tileClass(on),
                      "flex h-full items-start gap-3",
                    )}
                    aria-pressed={on}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-[11px]",
                        on
                          ? "bg-primary text-white"
                          : "bg-surface-2 text-subtle",
                      )}
                    >
                      <MapPin className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink">
                        {l.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-subtle">
                        {l.address.line1}, {l.address.city}, {l.address.state}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          !suggestionsError && (
            <Placeholder
              icon={MapPin}
              title="No locations to show yet"
              body="Locations near the practice appear here."
            />
          )
        )}
        {nothingFree && (
          <div className="mt-4">
            <Banner tone="warning" title="No time is free for these tests here">
              {why.status === "loading"
                ? "Checking why…"
                : why.data && loc
                  ? (noFreeTimeMessage(why.data, loc.name) ?? (
                      <>
                        A time has just become free.{" "}
                        <button
                          type="button"
                          className="font-medium text-primary underline"
                          onClick={availability.reload}
                        >
                          Show it
                        </button>
                      </>
                    ))
                  : "Pick another location, or split the tests into two orders."}
            </Banner>
          </div>
        )}
      </StepCard>

      <StepCard
        icon={CalendarDays}
        title="Select date & time"
        description={
          loc
            ? `Free times at ${loc.name}. Highlighted dates have at least one free time.`
            : "Highlighted dates have at least one free time."
        }
      >
        {!hasTests ? (
          <Placeholder
            icon={ClipboardList}
            title="No tests chosen"
            body="Choose at least one test on the previous step to see free times."
          />
        ) : availability.status === "error" ? (
          <div className="space-y-3">
            <Banner tone="danger" title="Free times could not be loaded">
              {availability.error}
            </Banner>
            <Button variant="outline" size="sm" onClick={availability.reload}>
              Try again
            </Button>
          </div>
        ) : (
          <div
            className={cn(
              "grid gap-6 md:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]",
              availability.status === "loading" && "opacity-60",
            )}
            aria-busy={availability.status === "loading"}
          >
            <div className="rounded-ctl border border-hairline p-3">
              <div className="mb-2 flex items-center justify-between">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Previous month"
                  onClick={() => shiftMonth(-1)}
                  disabled={month <= firstMonth}
                >
                  <ChevronLeft />
                </Button>
                <span className="text-sm font-semibold text-ink">
                  {MONTH_FORMAT.format(new Date(Date.UTC(y, m, 1)))}
                </span>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Next month"
                  onClick={() => shiftMonth(1)}
                  disabled={month >= lastMonth}
                >
                  <ChevronRight />
                </Button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                  <span
                    key={d}
                    className="py-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle"
                  >
                    {d}
                  </span>
                ))}
                {cells.map((d, i) => {
                  if (!d) return <span key={`e${i}`} />;
                  const avail = isOpen(byDate.get(d));
                  const sel = d === date;
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={!avail}
                      onClick={() => pick(d)}
                      className={cn(
                        "num mx-auto grid size-9 place-items-center rounded-full text-[12.5px] transition",
                        sel
                          ? "bg-primary font-semibold text-white shadow-brand"
                          : avail
                            ? "bg-primary-soft font-semibold text-primary-text hover:bg-primary-ring"
                            : "text-subtle/50",
                        d === today && !sel && "ring-1 ring-field",
                      )}
                      aria-label={`${d}${avail ? ", available" : ", unavailable"}`}
                      aria-pressed={sel}
                    >
                      {Number(d.slice(8))}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center gap-4 border-t border-line-soft pt-3 text-[11.5px] text-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-primary-soft ring-1 ring-primary-ring" />
                  Free
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-primary" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full ring-1 ring-field" />
                  Today
                </span>
              </div>
            </div>
            <div className="min-w-0">
              {date && day ? (
                <>
                  <SectionLabel>Times</SectionLabel>
                  <p className="mb-3 mt-0.5 text-[15px] font-semibold text-ink">
                    {longDate(date)}
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {day.windows.map((w) => {
                      const on = windowId === w.windowId;
                      return (
                        <button
                          key={w.windowId}
                          type="button"
                          disabled={!w.available}
                          onClick={() => setWindowId(w.windowId)}
                          className={cn(
                            tileClass(on, !w.available),
                            "num flex items-center gap-2.5",
                          )}
                          aria-pressed={on}
                        >
                          <Clock
                            className={cn(
                              "size-4 shrink-0",
                              on ? "text-primary-text" : "text-subtle",
                            )}
                            aria-hidden
                          />
                          <span
                            className={cn(
                              "flex-1 text-[13px] font-semibold",
                              !w.available && "line-through",
                            )}
                          >
                            {fmtTime(w.start)} – {fmtTime(w.end)}
                          </span>
                          <span
                            className={cn(
                              "text-[11px] font-semibold",
                              w.available ? "text-ok-text" : "text-subtle",
                            )}
                          >
                            {w.available ? "Available" : "Full"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <Placeholder
                  icon={CalendarDays}
                  title={
                    availability.status === "loading"
                      ? "Loading free times…"
                      : openDates.length
                        ? "Pick a date"
                        : "No free times"
                  }
                  body={
                    availability.status === "loading"
                      ? undefined
                      : openDates.length
                        ? "Pick a highlighted date to see its times."
                        : "No free times in the next 12 weeks for these tests at this location."
                  }
                />
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!prev}
                  onClick={() => prev && pick(prev)}
                >
                  <ChevronLeft /> Previous available date
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!next}
                  onClick={() => next && pick(next)}
                >
                  Next available date <ChevronRight />
                </Button>
              </div>
            </div>
          </div>
        )}
      </StepCard>
    </div>
  );
}
