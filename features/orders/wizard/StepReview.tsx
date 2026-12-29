"use client";

import type * as React from "react";
import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  ClipboardList,
  Clock,
  MapPin,
  Pencil,
  StickyNote,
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
import { UPLOAD_KINDS } from "@/lib/orders-api";
import { NoteEditor } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Avatar, SectionLabel, StepCard, longDate } from "./WizardChrome";

function ReviewCard({
  title,
  icon,
  step,
  onEdit,
  children,
  className,
}: {
  title: string;
  icon: LucideIcon;
  step: number;
  onEdit: (s: number) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <StepCard
      icon={icon}
      title={title}
      className={className}
      actions={
        <Button
          size="sm"
          variant="outline-primary"
          onClick={() => onEdit(step)}
        >
          <Pencil className="!size-3" /> Edit
        </Button>
      }
    >
      <div className="text-[13px] text-ink">{children}</div>
    </StepCard>
  );
}

function Item({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt>
        <SectionLabel>{label}</SectionLabel>
      </dt>
      <dd className="num mt-1 break-words font-medium">{children}</dd>
    </div>
  );
}

interface Props {
  patient: Patient;
  provider?: ReferringProvider;
  locationName?: string;
  date: ISODate | "";
  window?: { start: string; end: string };
  tests: TestType[];
  codes: Icd10Code[];
  documents: OrderDocument[];
  note: string;
  setNote: (v: string) => void;
  onEdit: (s: number) => void;
}

/** Step 5: everything the user chose, before it is submitted. */
export function StepReview({
  patient,
  provider,
  locationName,
  date,
  window: w,
  tests,
  codes,
  documents,
  note,
  setNote,
  onEdit,
}: Props) {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-2">
        <ReviewCard
          onEdit={onEdit}
          title="Patient info"
          icon={UserRound}
          step={0}
        >
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Item label="Full name">
              {patient.firstName} {patient.lastName}
            </Item>
            <Item label="Date of birth">{fmtUS(patient.dob)}</Item>
            <Item label="Gender">
              {patient.sex === "F"
                ? "Female"
                : patient.sex === "M"
                  ? "Male"
                  : "Not stated"}
            </Item>
            <Item label="Phone">{patient.phone}</Item>
            <Item label="Email">{patient.email || "—"}</Item>
            <Item label="Insurance">
              {patient.insurance?.payer ?? "Self-pay"}
            </Item>
          </dl>
        </ReviewCard>
        <ReviewCard
          onEdit={onEdit}
          title="Appointment info"
          icon={CalendarDays}
          step={2}
        >
          <ul className="space-y-3">
            {(
              [
                [MapPin, "Location", locationName ?? "—"],
                [CalendarDays, "Date", date ? longDate(date, true) : "—"],
                [
                  Clock,
                  "Time",
                  w ? `${fmtTime(w.start)} – ${fmtTime(w.end)}` : "—",
                ],
              ] as [LucideIcon, string, string][]
            ).map(([Icon, label, value]) => (
              <li key={label} className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-primary-soft text-primary-text">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <SectionLabel>{label}</SectionLabel>
                  <p className="num font-medium">{value}</p>
                </div>
              </li>
            ))}
          </ul>
        </ReviewCard>
      </div>
      <ReviewCard
        onEdit={onEdit}
        title="Order info"
        icon={ClipboardList}
        step={1}
      >
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <SectionLabel>Requested by</SectionLabel>
            <p className="mt-1.5 flex items-center gap-2 font-medium">
              <Avatar
                name={provider?.name ?? ""}
                className="size-7 text-[10px]"
              />
              {provider?.name ?? "—"}
            </p>
          </div>
          <div>
            <SectionLabel>Custom panel ({tests.length})</SectionLabel>
            <ul className="mt-1.5 space-y-1">
              {tests.map((t) => (
                <li key={t.id} className="flex gap-3">
                  <span className="num w-12 shrink-0 text-subtle">{t.cpt}</span>
                  {t.name}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <SectionLabel>Diagnostic codes</SectionLabel>
            <ul className="mt-1.5 space-y-1">
              {codes.map((c) => (
                <li key={c.code} className="flex gap-3">
                  <span className="num w-16 shrink-0 font-semibold text-primary-text">
                    {c.code}
                  </span>
                  {c.description}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <SectionLabel>Uploaded documents</SectionLabel>
            {documents.length ? (
              <ul className="mt-1.5 space-y-1">
                {documents.map((d) => (
                  <li key={d.id} className="break-words">
                    <span className="text-subtle">
                      {UPLOAD_KINDS.find((k) => k.kind === d.kind)?.label ??
                        "Document"}
                      :
                    </span>{" "}
                    {d.fileName}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-subtle">None</p>
            )}
          </div>
        </div>
      </ReviewCard>
      <StepCard
        icon={StickyNote}
        title="Order note"
        description="Optional. Saved with the order."
      >
        <NoteEditor
          value={note}
          onChange={setNote}
          placeholder="Anything the Diagone team or technician should know"
        />
      </StepCard>
    </div>
  );
}
