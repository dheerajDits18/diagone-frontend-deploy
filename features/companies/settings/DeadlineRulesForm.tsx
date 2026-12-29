"use client";

import * as React from "react";
import { toast } from "sonner";
import { Field } from "@/components/shared/Form";
import { Section } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import { deadlinesApi } from "@/lib/deadlines-api";
import { bookingNoticeDays, businessDays, decisionDays } from "@/lib/deadlines";
import type { DeadlineRules, DeadlineSettings } from "@/types/domain";

type Key = keyof DeadlineRules;
const FIELDS: { key: Key; label: string; hint: string; suffix: string }[] = [
  {
    key: "verifyDays",
    label: "Verify insurance within",
    hint: "Counted from when the order is submitted.",
    suffix: "",
  },
  {
    key: "releaseDays",
    label: "Release unconfirmed visits",
    hint: "The held time becomes free for other patients.",
    suffix: " before the visit",
  },
  {
    key: "reportDueDays",
    label: "Report due within",
    hint: "Counted from when the results are submitted.",
    suffix: "",
  },
  {
    key: "reportWarningDays",
    label: "Show “Due soon”",
    hint: "Always fewer days than the report has.",
    suffix: " before the due date",
  },
];
const KEYS = FIELDS.map((f) => f.key);
const same = (a: DeadlineRules, b: DeadlineRules) =>
  KEYS.every((k) => a[k] === b[k]);

export function DeadlineRulesForm({
  settings,
  onSaved,
  onConflict,
}: {
  settings: DeadlineSettings;
  onSaved: (s: DeadlineSettings) => void;
  onConflict: () => Promise<void>;
}) {
  const { rules: saved, defaults, limits, version } = settings;
  const [rules, setRules] = React.useState(saved);
  const [busy, setBusy] = React.useState(false);
  const changed = !same(rules, saved);
  const notice = bookingNoticeDays(rules);
  const noticeNow = settings.bookingNoticeDays;

  const set = (key: Key, value: number) =>
    setRules((r) => {
      const next = { ...r, [key]: value };
      // A shorter report time can leave no room for the warning.
      next.reportWarningDays = Math.min(
        next.reportWarningDays,
        next.reportDueDays - 1,
      );
      return next;
    });
  const options = (key: Key) => {
    const { min, max } = limits[key];
    const top =
      key === "reportWarningDays"
        ? Math.min(max, rules.reportDueDays - 1)
        : max;
    return Array.from({ length: top - min + 1 }, (_, i) => min + i);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !changed) return;
    setBusy(true);
    try {
      onSaved(await deadlinesApi.save({ ...rules, version }));
      toast.success("Deadlines saved", {
        description: "Orders already submitted keep their dates.",
      });
    } catch (reason) {
      // The API client has already shown the message.
      if (reason instanceof ApiError && reason.code === "VERSION_CONFLICT")
        await onConflict();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Deadlines">
      <form onSubmit={save} className="space-y-4">
        <p className="text-[12.5px] text-muted">
          Counted in business days, without weekends, holidays and your closed
          days. Order deadlines are at 5:00 PM at the visit&apos;s location. A
          change never moves a date already set on an order.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              htmlFor={`deadline-${f.key}`}
              hint={f.hint}
            >
              <Select
                value={String(rules[f.key])}
                onValueChange={(v) => set(f.key, Number(v))}
                disabled={busy}
              >
                <SelectTrigger id={`deadline-${f.key}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options(f.key).map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n === 0 ? "Off" : `${businessDays(n)}${f.suffix}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ))}
        </div>
        <div
          role="status"
          className={`rounded-md border px-4 py-3 text-[12.5px] ${
            notice === noticeNow
              ? "border-hairline bg-slate-50"
              : "border-amber-200 bg-[#fdf0d5]"
          }`}
        >
          <p className="font-semibold">
            Clinics {notice === noticeNow ? "" : "will "}need to book at least{" "}
            {businessDays(notice)} ahead
            {notice === noticeNow ? "." : ` (now ${noticeNow}).`}
          </p>
          <p className="mt-0.5 text-muted">
            Staff decide on unverified orders{" "}
            {businessDays(decisionDays(rules))} before the visit, one day before
            release. Both follow from the values above.
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {!same(rules, defaults) && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => setRules(defaults)}
            >
              Use defaults
            </Button>
          )}
          {changed && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setRules(saved)}
            >
              Discard changes
            </Button>
          )}
          <Button type="submit" disabled={busy || !changed}>
            {busy ? "Saving…" : "Save deadlines"}
          </Button>
        </div>
      </form>
    </Section>
  );
}
