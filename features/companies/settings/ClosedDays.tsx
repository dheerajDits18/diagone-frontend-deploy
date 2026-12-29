"use client";

import * as React from "react";
import { toast } from "sonner";
import { Field } from "@/components/shared/Form";
import { Section } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { addDays, fmtDate } from "@/lib/dates";
import { deadlinesApi } from "@/lib/deadlines-api";
import { todayIn } from "@/lib/deadlines";
import type { ClosedDayVisit, DeadlineSettings } from "@/types/domain";

/** The API's limits. */
const MAX_AHEAD_DAYS = 730;
const MAX_REASON = 120;

export function ClosedDays({
  settings,
  onSaved,
}: {
  settings: DeadlineSettings;
  onSaved: (s: DeadlineSettings) => void;
}) {
  const [date, setDate] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [errors, setErrors] = React.useState<{
    date?: string;
    reason?: string;
  }>({});
  const [visits, setVisits] = React.useState<ClosedDayVisit[] | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const { closedDays, holidays, locations } = settings;
  // The earliest date it is now at any location, as the API checks it.
  const today =
    locations.map((l) => todayIn(l.timeZone)).sort()[0] ??
    todayIn("America/Chicago");
  const lastDay = addDays(today, MAX_AHEAD_DAYS);

  const dateError = () => {
    if (!date) return "Choose a date.";
    if (date < today || date > lastDay)
      return "Choose a day from today up to two years ahead.";
    if ([0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay()))
      return "That is a weekend, so it is closed already.";
    if (holidays.includes(date))
      return "That is a holiday, so it is closed already.";
    if (closedDays.some((d) => d.date === date))
      return "That day is already on the list.";
  };

  const close = async (confirmed: boolean) => {
    if (busy) return;
    const found = {
      date: dateError(),
      reason: reason.trim() ? undefined : "Enter a reason.",
    };
    setErrors(found);
    if (found.date || found.reason) return;
    setBusy("add");
    try {
      onSaved(
        await deadlinesApi.closeDay({
          date,
          reason: reason.trim(),
          ...(confirmed ? { confirmVisits: true as const } : {}),
        }),
      );
      toast.success(`${fmtDate(date, true)} is closed`);
      setVisits(null);
      setDate("");
      setReason("");
    } catch (e) {
      if (e instanceof ApiError && e.code === "CLOSED_DAY_HAS_VISITS")
        setVisits((e.details?.visits as ClosedDayVisit[]) ?? []);
      // The API client has already shown any other message.
      else setVisits(null);
    } finally {
      setBusy(null);
    }
  };

  const reopen = async (id: string, day: string) => {
    if (busy) return;
    setBusy(id);
    try {
      onSaved(await deadlinesApi.reopenDay(id));
      toast.success(`${fmtDate(day, true)} is open again`);
    } catch {
      // The API client has already shown the message.
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section title="Extra closed days">
      <div className="space-y-4">
        <p className="text-[12.5px] text-muted">
          Clinics can&apos;t book these days, and deadlines skip them. Weekends
          and holidays are closed already.
        </p>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void close(false);
          }}
          className="grid items-start gap-3 sm:grid-cols-[11rem_1fr_auto]"
        >
          <Field label="Date" htmlFor="closed-date" error={errors.date}>
            <Input
              id="closed-date"
              type="date"
              min={today}
              max={lastDay}
              value={date}
              invalid={!!errors.date}
              disabled={busy !== null}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Reason" htmlFor="closed-reason" error={errors.reason}>
            <Input
              id="closed-reason"
              value={reason}
              maxLength={MAX_REASON}
              placeholder="Staff training"
              invalid={!!errors.reason}
              disabled={busy !== null}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <Button
            type="submit"
            variant="outline"
            disabled={busy !== null}
            className="sm:mt-[26px]"
          >
            {busy === "add" ? "Adding…" : "Add closed day"}
          </Button>
        </form>
        {closedDays.length ? (
          <ul className="divide-y divide-hairline border-y border-hairline">
            {closedDays.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-3 py-2 text-[12.5px]"
              >
                <span className="min-w-0 break-words">
                  <span className="font-medium">{fmtDate(d.date, true)}</span>
                  <span className="text-muted"> · {d.reason}</span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  aria-label={`Remove closed day ${fmtDate(d.date, true)}`}
                  onClick={() => reopen(d.id, d.date)}
                >
                  {busy === d.id ? "Removing…" : "Remove"}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-subtle">No extra closed days.</p>
        )}
        {holidays.length > 0 && (
          <p className="text-[12px] text-subtle">
            Holidays, the same for every company:{" "}
            {holidays.map((d) => fmtDate(d, true)).join(", ")}.
          </p>
        )}
      </div>
      <Dialog
        open={visits !== null}
        onOpenChange={(open) => !open && !busy && setVisits(null)}
      >
        {visits && (
          <DialogContent
            title={`${visits.length} visit${visits.length === 1 ? " is" : "s are"} booked on ${fmtDate(date, true)}`}
            description="Closing the day stops new bookings. It does not move or cancel these visits."
            footer={
              <>
                <Button
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => setVisits(null)}
                >
                  Keep the day open
                </Button>
                <Button disabled={busy !== null} onClick={() => close(true)}>
                  {busy ? "Closing…" : "Close the day anyway"}
                </Button>
              </>
            }
          >
            <ul className="num max-h-60 space-y-1 overflow-y-auto text-[13px]">
              {visits.map((v) => (
                <li key={v.orderId}>{v.orderNumber}</li>
              ))}
            </ul>
            <p className="mt-3 text-[12.5px] text-muted">
              They stay booked and are marked for operations, who can move them
              or run them anyway.
            </p>
          </DialogContent>
        )}
      </Dialog>
    </Section>
  );
}
