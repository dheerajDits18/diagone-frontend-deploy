"use client";

import { Calendar, MapPin, Pencil } from "lucide-react";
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
import { initials } from "@/lib/utils";
import { NoteEditor } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";

function ReviewCard({
  title,
  step,
  onEdit,
  children,
}: {
  title: string;
  step: number;
  onEdit: (s: number) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-hairline bg-surface">
      <div className="flex items-center justify-between px-5 pt-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <Button
          size="sm"
          variant="outline-primary"
          onClick={() => onEdit(step)}
        >
          <Pencil className="!size-3" /> Edit
        </Button>
      </div>
      <div className="px-5 pb-5 pt-3 text-[12.5px]">{children}</div>
    </section>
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
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <ReviewCard onEdit={onEdit} title="Patient info" step={0}>
          <dl className="space-y-2">
            {(
              [
                ["Full name", `${patient.firstName} ${patient.lastName}`],
                ["DOB", fmtUS(patient.dob)],
                [
                  "Gender",
                  patient.sex === "F"
                    ? "Female"
                    : patient.sex === "M"
                      ? "Male"
                      : "Not stated",
                ],
                ["Phone", patient.phone],
                ["Email", patient.email || "—"],
                ["Insurance", patient.insurance?.payer ?? "Self-pay"],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="flex gap-3">
                <dt className="w-24 shrink-0 font-medium">{k}</dt>
                <dd className="num">{v}</dd>
              </div>
            ))}
          </dl>
        </ReviewCard>
        <ReviewCard onEdit={onEdit} title="Appointment info" step={2}>
          <div className="space-y-2">
            <p className="flex items-center gap-2">
              <MapPin className="size-4 text-primary" /> {locationName ?? "—"}
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="size-4 text-primary" />{" "}
              {date
                ? new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })
                : "—"}
            </p>
            <p className="num flex items-center gap-2">
              <span className="w-4 text-center text-primary">◷</span>{" "}
              {w ? `${fmtTime(w.start)} – ${fmtTime(w.end)}` : "—"}
            </p>
          </div>
        </ReviewCard>
      </div>
      <ReviewCard onEdit={onEdit} title="Order info" step={1}>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 font-medium">Requested by</p>
              <p className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-full bg-[#e0e7ff] text-[10px] font-semibold text-[#4f46e5]">
                  {initials((provider?.name ?? "").replace("Dr. ", ""))}
                </span>
                {provider?.name}
              </p>
            </div>
            <div>
              <p className="mb-1.5 font-medium">Custom panel</p>
              <ul className="space-y-1">
                {tests.map((t) => (
                  <li key={t.id} className="flex gap-3">
                    <span className="num w-12 text-subtle">{t.cpt}</span>
                    {t.name}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 font-medium">Diagnostic codes</p>
              <ul className="space-y-1">
                {codes.map((c) => (
                  <li key={c.code} className="flex gap-3">
                    <span className="num w-16 font-medium">{c.code}</span>
                    {c.description}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1.5 font-medium">Uploaded documents</p>
              {documents.length ? (
                <ul className="space-y-1">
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
                <p className="text-subtle">None</p>
              )}
            </div>
          </div>
        </div>
      </ReviewCard>
      <section className="rounded-md border border-hairline bg-surface p-5">
        <h2 className="mb-3 text-[15px] font-semibold">Order note</h2>
        <NoteEditor
          value={note}
          onChange={setNote}
          placeholder="Anything the Diagone team or technician should know"
        />
      </section>
    </div>
  );
}
