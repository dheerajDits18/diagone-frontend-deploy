"use client";

import { FileText, Plus } from "lucide-react";
import type { ApiOrder } from "@/lib/api-types";
import type { OrderTest, TestFinding, TestReportWording } from "@/types/domain";
import { Field, RadioGroup } from "@/components/shared/Form";
import { Section } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { fmtStamp } from "@/lib/dates";
import { resultFileUrl } from "@/lib/orders-api";
import {
  hasPart,
  isOwn,
  partName,
  partText,
  reportParts,
} from "@/lib/report-parts";
import { NA_OPTIONS } from "./DoctorTestResult";
import { RecordedAnswers, ValuesTable, valuesLine } from "./RecordedValues";

/** One ordered test: what was recorded, then the doctor's own result and impression. */
export function TestFindingSection({
  order,
  test: t,
  finding,
  onChange,
  disabled,
  error,
}: {
  order: ApiOrder;
  test: OrderTest;
  finding: TestFinding;
  onChange: (finding: TestFinding) => void;
  disabled: boolean;
  error: string | null;
}) {
  const wording = t.record?.wording;
  const hasImpression = hasPart(wording, "impression");
  const title = (
    <>
      {t.test.name}{" "}
      <span className="text-[12.5px] font-normal text-subtle">
        CPT {t.test.cpt}
      </span>
    </>
  );
  if (t.status !== "performed")
    return (
      <Section title={title}>
        <p className="text-[12.5px] text-muted">
          {t.declination
            ? `Patient declined: ${t.declination.reason}. ${t.declination.explanation}`
            : "This test was not performed."}
        </p>
      </Section>
    );

  const set = (change: Partial<TestFinding>) =>
    onChange({ ...finding, ...change });
  const add = (sentence: string) =>
    set({
      impression: [finding.impression.trimEnd(), sentence]
        .filter(Boolean)
        .join(" "),
    });
  return (
    <Section title={title}>
      <div className="space-y-4 text-[12.5px]">
        {!!t.record?.valueFields.length && (
          <ValuesTable fields={t.record.valueFields} values={t.record.values} />
        )}
        {!!t.record?.answers.length && (
          <RecordedAnswers
            questions={t.record.questions}
            answers={t.record.answers}
          />
        )}
        {t.notes && (
          <p>
            <span className="text-subtle">Technician&apos;s notes</span>{" "}
            {t.notes}
          </p>
        )}
        {t.resultFiles.map((f) => (
          <button
            key={f.id}
            type="button"
            className="flex items-center gap-1.5 text-primary hover:underline"
            onClick={() =>
              window.open(
                resultFileUrl(order.id, t.id, f.id),
                "_blank",
                "noopener",
              )
            }
          >
            <FileText className="size-3.5" /> {f.fileName}
          </button>
        ))}
        <Earlier order={order} test={t} />
        <Field label="Result" optional={!wording?.resultRequired} error={error}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <RadioGroup
              name={`result-${t.id}`}
              value={finding.result ?? ""}
              onChange={(result) => set({ result })}
              options={NA_OPTIONS}
              disabled={disabled}
            />
            {finding.result && !disabled && (
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => set({ result: null })}
              >
                Clear
              </button>
            )}
          </div>
        </Field>
        {hasImpression && (
          <Field label="Impression" htmlFor={`impression-${t.id}`} optional>
            <Textarea
              id={`impression-${t.id}`}
              rows={3}
              maxLength={4000}
              disabled={disabled}
              value={finding.impression}
              onChange={(e) => set({ impression: e.target.value })}
            />
          </Field>
        )}
        {hasImpression && !disabled && !!wording?.phrases.length && (
          <div className="space-y-1.5">
            <p className="text-subtle">Add a ready-made sentence</p>
            <div className="flex flex-wrap gap-2">
              {wording.phrases.map((p) => (
                <Button
                  key={p}
                  size="sm"
                  variant="outline"
                  className="h-auto max-w-full whitespace-normal py-1 text-left"
                  disabled={finding.impression.includes(p)}
                  onClick={() => add(p)}
                >
                  <Plus className="!size-3 shrink-0" /> {p}
                </Button>
              ))}
            </div>
          </div>
        )}
        {wording && <ReportWording wording={wording} testName={t.test.name} />}
      </div>
    </Section>
  );
}

/** What the report adds or leaves out by itself, so the doctor knows what the signature is under. */
function ReportWording({
  wording,
  testName,
}: {
  wording: TestReportWording;
  testName: string;
}) {
  const parts = reportParts(wording);
  const off = parts.filter((p) => !p.isOn && !isOwn(p));
  const added = parts.flatMap((p) => {
    const text = p.isOn ? partText(p, wording) : "";
    return text ? [{ id: p.id, title: p.title, text }] : [];
  });
  const heading = wording.heading === testName ? "" : wording.heading;
  if (!heading && !added.length && !off.length) return null;
  return (
    <div className="space-y-1 border-t border-hairline pt-3 text-subtle">
      {(heading || added.length > 0) && (
        <p className="font-medium text-muted">
          Also printed in the report for this test
        </p>
      )}
      {heading && <p>{heading}</p>}
      {added.map((a) => (
        <p key={a.id} className="whitespace-pre-line">
          {a.title && `${a.title}: `}
          {a.text}
        </p>
      ))}
      {off.length > 0 && (
        <p>Not in the report: {off.map(partName).join(", ")}</p>
      )}
    </div>
  );
}

/** What was recorded each time this test was sent back. */
function Earlier({ order, test }: { order: ApiOrder; test: OrderTest }) {
  const earlier = (order.corrections ?? []).flatMap((c) =>
    c.tests
      .filter((t) => t.orderTestId === test.id)
      .map((t) => ({ ...t, correction: c })),
  );
  if (!earlier.length) return null;
  const { questions = [], valueFields = [] } = test.record ?? {};
  return (
    <div className="space-y-3 rounded-md border border-hairline bg-slate-50/60 p-3">
      <p className="font-medium">Recorded before correction</p>
      {earlier.map((t) => {
        const values = valuesLine(valueFields, t.values);
        return (
          <div key={t.correction.id} className="space-y-1">
            {values && <p className="tabular-nums">{values}</p>}
            <RecordedAnswers questions={questions} answers={t.answers} />
            {t.notes && <p>Notes: {t.notes}</p>}
            <p className="text-subtle">Files: {t.files.join(", ")}</p>
            <p className="text-subtle">
              Sent back by {t.correction.sentBackBy} on{" "}
              {fmtStamp(t.correction.sentBackAt)}: {t.correction.reason}
            </p>
          </div>
        );
      })}
    </div>
  );
}
