"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import type { DiagoneLocation, ISODate } from "@/types/domain";
import type { DayAvailability, LocationSuggestions } from "@/lib/api-types";
import { fmtTime, todayISO } from "@/lib/dates";
import { todayIn } from "@/lib/deadlines";
import { noFreeTimeMessage } from "@/lib/no-free-time";
import { cn } from "@/lib/utils";
import { useCatalog } from "@/context/Catalog";
import { Field } from "@/components/shared/Form";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNoFreeTime, type Availability } from "../useAvailability";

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
      <section className="rounded-md border border-hairline bg-surface p-5">
        <Field
          label="Location"
          hint={
            loc
              ? `${loc.address.line1}, ${loc.address.city}, ${loc.address.state}`
              : undefined
          }
        >
          <Select value={locationId} onValueChange={setLocationId}>
            <SelectTrigger className="h-10 max-w-md">
              <span className="flex items-center gap-2 truncate">
                <MapPin className="size-4 shrink-0 text-primary" />
                <SelectValue placeholder="Select location" />
              </span>
            </SelectTrigger>
            <SelectContent>
              {suggestions.map((s, i) => (
                <SelectItem key={s.location.id} value={s.location.id}>
                  {s.location.name} · {Math.round(s.miles)} mi
                  {i === 0 ? " · Nearest" : ""}
                </SelectItem>
              ))}
              {extra.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.name} · {l.address.city}, {l.address.state}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {suggestionsError && (
          <div className="mt-3">
            <Banner tone="danger" title="Locations could not be loaded">
              {suggestionsError}
            </Banner>
          </div>
        )}
        {nothingFree && (
          <div className="mt-3">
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
      </section>
      <section className="rounded-md border border-hairline bg-surface p-5">
        <h2 className="mb-4 text-[15px] font-semibold">
          Select date &amp; time
        </h2>
        {!hasTests ? (
          <p className="text-[12.5px] text-subtle">
            Choose at least one test on the previous step to see free times.
          </p>
        ) : availability.status === "error" ? (
          <div className="space-y-2">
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
              "grid gap-6 md:grid-cols-[300px_1fr]",
              availability.status === "loading" && "opacity-60",
            )}
            aria-busy={availability.status === "loading"}
          >
            <div>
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
                <span className="text-[13px] font-semibold">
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
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-subtle">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                  <span key={d} className="py-1">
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
                        "num grid h-8 place-items-center rounded-full text-[12px] transition",
                        sel
                          ? "bg-navy font-semibold text-white"
                          : avail
                            ? "bg-primary-soft font-medium text-primary hover:bg-sky-100"
                            : "text-slate-300",
                        d === today && !sel && "ring-1 ring-slate-300",
                      )}
                      aria-label={`${d}${avail ? ", available" : ", unavailable"}`}
                      aria-pressed={sel}
                    >
                      {Number(d.slice(8))}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              {date && day ? (
                <>
                  <p className="mb-3 text-[13px] font-semibold">
                    {new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {day.windows.map((w) => (
                      <button
                        key={w.windowId}
                        type="button"
                        disabled={!w.available}
                        onClick={() => setWindowId(w.windowId)}
                        className={cn(
                          "num flex items-center justify-between rounded-md border px-3 py-2 text-[12.5px] transition",
                          windowId === w.windowId
                            ? "border-primary bg-primary-soft font-semibold text-primary ring-1 ring-primary"
                            : "border-hairline hover:border-primary",
                          !w.available &&
                            "cursor-not-allowed text-slate-400 line-through",
                        )}
                        aria-pressed={windowId === w.windowId}
                      >
                        {fmtTime(w.start)} – {fmtTime(w.end)}
                        <span className="text-[11px] font-normal text-subtle no-underline">
                          {w.available ? "Available" : "Full"}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-[12.5px] text-subtle">
                  {availability.status === "loading"
                    ? "Loading free times…"
                    : openDates.length
                      ? "Pick a highlighted date."
                      : "No free times in the next 12 weeks for these tests at this location."}
                </p>
              )}
              <div className="mt-4 flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!prev}
                  onClick={() => prev && pick(prev)}
                >
                  <ChevronLeft className="!size-3.5" /> Previous available date
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!next}
                  onClick={() => next && pick(next)}
                >
                  Next available date <ChevronRight className="!size-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
