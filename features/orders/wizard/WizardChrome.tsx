"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  Check,
  ClipboardList,
  Clock,
  FileText,
  MapPin,
  Stethoscope,
  UserRound,
} from "lucide-react";
import type {
  Icd10Code,
  ISODate,
  OrderDocument,
  Patient,
  ReferringProvider,
  TestType,
} from "@/types/domain";
import { fmtTime, fmtUS } from "@/lib/dates";
import { cn, initials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/* ------------------------------------------------------------------ */
/* Small building blocks shared by the steps                           */
/* ------------------------------------------------------------------ */

/** Small uppercase label above a group of fields or a list. */
export function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle",
        className,
      )}
    >
      {children}
    </p>
  );
}

/** A Clinova card with a title row, an optional subtitle and actions on the right. */
export function StepCard({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader className="flex-nowrap items-start">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-primary-soft text-primary-text">
              <Icon className="size-5" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {actions}
          </div>
        )}
      </CardHeader>
      <CardContent className={bodyClassName}>{children}</CardContent>
    </Card>
  );
}

/** Icon tile, bold title and a muted line, for "nothing here yet". */
export function Placeholder({
  icon: Icon,
  title,
  body,
  className,
}: {
  icon: LucideIcon;
  title: string;
  body?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-ctl border border-dashed border-hairline bg-surface-2/60 p-4",
        className,
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-primary-soft text-primary-text">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-ink">{title}</p>
        {body && <p className="text-[12.5px] text-subtle">{body}</p>}
      </div>
    </div>
  );
}

/** Round initials badge for a person. */
export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-[12px] font-semibold text-primary-text",
        className,
      )}
      aria-hidden
    >
      {initials(name.replace(/^Dr\.\s*/, "")) || "?"}
    </span>
  );
}

/** Visual-only check box, for tiles that are themselves the button. */
export function TickBox({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-[18px] shrink-0 place-items-center rounded-[6px] border transition",
        on ? "border-primary bg-primary text-white" : "border-field bg-surface",
      )}
    >
      {on && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  );
}

/** Class names for a selectable option tile. */
export const tileClass = (selected: boolean, disabled?: boolean) =>
  cn(
    "relative w-full rounded-ctl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-[0.2rem] focus-visible:ring-primary/18",
    selected
      ? "border-primary bg-primary-soft text-primary-text"
      : "border-hairline bg-surface text-ink hover:border-primary/40",
    disabled && "cursor-not-allowed opacity-55 hover:border-hairline",
  );

export const longDate = (date: ISODate, year = false) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    ...(year ? { year: "numeric" } : {}),
  });

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */

export interface StepDef {
  title: string;
  description: string;
}

/**
 * Numbered steps. A done step can be clicked to go back to it, exactly as Back would;
 * later steps cannot be clicked, so the step checks still run on Next.
 */
export function WizardStepper({
  steps,
  current,
  onGoBack,
  disabled,
}: {
  steps: StepDef[];
  current: number;
  onGoBack: (index: number) => void;
  disabled?: boolean;
}) {
  return (
    <Card>
      <ol className="flex items-start gap-2 px-4 py-4 md:px-6 md:py-5">
        {steps.map((s, i) => {
          const done = i < current;
          const active = i === current;
          const clickable = done && !disabled;
          const circle = (
            <span
              className={cn(
                "num grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold transition",
                done && "bg-primary text-white",
                active && "bg-primary text-white ring-4 ring-primary-soft",
                !done &&
                  !active &&
                  "border border-hairline bg-surface-2 text-subtle",
              )}
            >
              {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
          );
          const label = (
            <span
              className={cn(
                "min-w-0 text-left",
                active ? "block" : "hidden lg:block",
              )}
            >
              <span
                className={cn(
                  "block truncate text-sm font-semibold",
                  done || active ? "text-ink" : "text-subtle",
                )}
              >
                {s.title}
              </span>
              <span className="hidden truncate text-xs text-subtle xl:block">
                {s.description}
              </span>
            </span>
          );
          return (
            <li
              key={s.title}
              className={cn(
                "flex min-w-0 items-center gap-2",
                i < steps.length - 1 ? "flex-1" : "shrink-0",
              )}
              aria-current={active ? "step" : undefined}
            >
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onGoBack(i)}
                  className="group flex min-w-0 items-center gap-3 rounded-ctl p-0.5 transition hover:opacity-85 focus-visible:outline-none focus-visible:ring-[0.2rem] focus-visible:ring-primary/18"
                  aria-label={`Go back to step ${i + 1}: ${s.title}`}
                >
                  {circle}
                  {label}
                </button>
              ) : (
                <span className="flex min-w-0 items-center gap-3 p-0.5">
                  {circle}
                  {label}
                </span>
              )}
              {i < steps.length - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    "mx-1 h-0.5 min-w-4 flex-1 rounded-full transition-colors",
                    done ? "bg-primary" : "bg-hairline",
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Order summary (right-hand column)                                   */
/* ------------------------------------------------------------------ */

function SummaryRow({
  icon: Icon,
  label,
  children,
  empty,
}: {
  icon: LucideIcon;
  label: string;
  children?: React.ReactNode;
  empty: string;
}) {
  return (
    <div className="flex gap-3 py-3.5 first:pt-0 last:pb-0">
      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-surface-2 text-subtle">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <SectionLabel>{label}</SectionLabel>
        <div className="mt-1 text-[13px] text-ink">
          {children ?? <p className="text-subtle">{empty}</p>}
        </div>
      </div>
    </div>
  );
}

/** Everything the wizard holds so far. Read-only; nothing here is saved by itself. */
export function OrderSummary({
  patient,
  practiceName,
  practiceLocationName,
  provider,
  tests,
  codes,
  locationName,
  date,
  window: w,
  documents,
  savedId,
}: {
  patient?: Patient;
  practiceName?: string;
  practiceLocationName?: string;
  provider?: ReferringProvider;
  tests: TestType[];
  codes: Icd10Code[];
  locationName?: string;
  date: ISODate | "";
  window?: { start: string; end: string };
  documents: OrderDocument[];
  savedId: string | null;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>Order summary</CardTitle>
          <CardDescription>Updates as you complete each step.</CardDescription>
        </div>
        {savedId ? (
          <Badge tone="teal" dot>
            Draft saved
          </Badge>
        ) : (
          <Badge tone="neutral">Not saved</Badge>
        )}
      </CardHeader>
      <CardContent className="divide-y divide-line-soft">
        <SummaryRow icon={UserRound} label="Patient" empty="No patient yet">
          {patient && (
            <div className="flex items-center gap-2.5">
              <Avatar
                name={`${patient.firstName} ${patient.lastName}`}
                className="size-8 text-[11px]"
              />
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {patient.firstName} {patient.lastName}
                </p>
                <p className="num text-[12px] text-subtle">
                  DOB {fmtUS(patient.dob)} ·{" "}
                  {patient.insurance ? patient.insurance.payer : "Self-pay"}
                </p>
              </div>
            </div>
          )}
        </SummaryRow>
        <SummaryRow
          icon={Stethoscope}
          label="Practice"
          empty="No practice selected"
        >
          {practiceName && (
            <div>
              <p className="font-semibold">{practiceName}</p>
              {practiceLocationName && (
                <p className="text-[12px] text-subtle">
                  {practiceLocationName}
                </p>
              )}
              {provider && (
                <p className="text-[12px] text-subtle">
                  Requested by {provider.name}
                </p>
              )}
            </div>
          )}
        </SummaryRow>
        <SummaryRow
          icon={ClipboardList}
          label={tests.length ? `Tests (${tests.length})` : "Tests"}
          empty="No tests chosen"
        >
          {tests.length > 0 && (
            <ul className="space-y-1">
              {tests.map((t) => (
                <li key={t.id} className="flex gap-2">
                  <span className="num w-12 shrink-0 text-[12px] text-subtle">
                    {t.cpt}
                  </span>
                  <span className="min-w-0">{t.name}</span>
                </li>
              ))}
            </ul>
          )}
          {codes.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {codes.map((c) => (
                <Badge key={c.code} tone="neutral" className="num">
                  {c.code}
                </Badge>
              ))}
            </div>
          )}
        </SummaryRow>
        <SummaryRow
          icon={CalendarDays}
          label="Appointment"
          empty="No time chosen"
        >
          {(locationName || date) && (
            <div className="space-y-1">
              {locationName && (
                <p className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0 text-primary-text" />
                  <span className="min-w-0 truncate">{locationName}</span>
                </p>
              )}
              {date && (
                <p className="flex items-center gap-1.5">
                  <CalendarDays className="size-3.5 shrink-0 text-primary-text" />
                  {longDate(date)}
                </p>
              )}
              <p className="num flex items-center gap-1.5">
                <Clock className="size-3.5 shrink-0 text-primary-text" />
                {w ? (
                  `${fmtTime(w.start)} – ${fmtTime(w.end)}`
                ) : (
                  <span className="text-subtle">No time chosen</span>
                )}
              </p>
            </div>
          )}
        </SummaryRow>
        <SummaryRow icon={FileText} label="Documents" empty="None attached">
          {documents.length > 0 && (
            <ul className="space-y-1">
              {documents.map((d) => (
                <li key={d.id} className="truncate">
                  {d.fileName}
                </li>
              ))}
            </ul>
          )}
        </SummaryRow>
      </CardContent>
    </Card>
  );
}
