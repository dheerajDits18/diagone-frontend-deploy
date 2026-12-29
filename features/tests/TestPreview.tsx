"use client";

import * as React from "react";
import { RadioGroup, YesNo } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { limitText } from "@/lib/limits";
import { hasPart, partName, partText, reportParts } from "@/lib/report-parts";
import type { AgeLimit, Question, TestContent } from "@/types/domain";
import { ReportPreviewButton } from "./ReportPreviewButton";

const nothing = () => {};

const ages = (l: AgeLimit) =>
  l.toAge === null ? `${l.fromAge} and over` : `${l.fromAge} to ${l.toAge}`;
/** Everything one version of a test says, read-only: a draft before publishing, or a past version. */
export function TestPreview({
  testId,
  title,
  content: t,
  history,
  onClose,
}: {
  testId: string;
  title: string;
  content: TestContent;
  /** The company's medical history list, for the wording of the questions the test needs. */
  history: Question[];
  onClose: () => void;
}) {
  const { questions, values, historyQuestionIds, preparation, report } =
    t.profile;
  const needed = history.filter((q) => historyQuestionIds.includes(q.id));
  const gone = historyQuestionIds.length - needed.length;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-3xl"
        title={title}
        description="Read-only. Nothing here is saved."
        footer={
          <>
            <ReportPreviewButton testId={testId} content={t} />
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </>
        }
      >
        <div className="space-y-6 text-[13px]">
          <Part title="Details">
            <p className="font-medium">
              {t.name || "No name"}{" "}
              <span className="font-normal text-subtle">
                CPT {t.cpt || "not set"}
              </span>
            </p>
            {t.description && (
              <p className="mt-1 whitespace-pre-line text-muted">
                {t.description}
              </p>
            )}
            <p className="mt-2 text-muted">
              Technician is asked: {t.testingPrompt || "not set"}
            </p>
            <p className="mt-1 text-muted">
              Needs a hearing test: {t.profile.needsHearingTest ? "yes" : "no"}
            </p>
          </Part>

          <Part title="Medical history questions">
            {needed.length ? (
              <ol className="list-decimal space-y-1 pl-5">
                {needed.map((q) => (
                  <li key={q.id}>{q.prompt}</li>
                ))}
              </ol>
            ) : (
              <None />
            )}
            {gone > 0 && (
              <p className="mt-1 text-subtle">
                {gone} more {gone === 1 ? "question is" : "questions are"} no
                longer in your list.
              </p>
            )}
          </Part>

          <Part title="Questions for this test">
            {questions.length ? (
              <ol className="space-y-3">
                {questions.map((q, i) => (
                  <li key={q.id}>
                    <p className="mb-1.5 font-medium">
                      {i + 1}. {q.prompt || "No question text"}
                      {!q.required && (
                        <span className="font-normal text-subtle">
                          {" "}
                          (optional)
                        </span>
                      )}
                    </p>
                    <Answer question={q} />
                    {q.showIf && (
                      <p className="mt-1 text-[12px] text-subtle">
                        Only asked if the answer to &quot;
                        {questions.find((x) => x.id === q.showIf!.questionId)
                          ?.prompt ?? "a missing question"}
                        &quot; is {q.showIf.value || "not set"}.
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <None />
            )}
          </Part>

          <Part title="Measured values and normal limits">
            {values.length ? (
              <Table>
                <THead>
                  <TR>
                    <TH>Value</TH>
                    <TH>Age</TH>
                    <TH>Normal limits</TH>
                    <TH>Note</TH>
                  </TR>
                </THead>
                <TBody>
                  {values.map((v) => {
                    const rows = v.limits.length ? v.limits : [null];
                    return rows.map((l, i) => (
                      <TR key={`${v.id}-${i}`}>
                        {i === 0 && (
                          <TD rowSpan={rows.length} className="align-top">
                            <p className="font-medium">
                              {v.label || "No name"}
                              {v.unit && ` (${v.unit})`}
                            </p>
                            <p className="text-[12px] text-subtle">
                              {v.sides === "left_right"
                                ? "Left and right"
                                : "One number"}
                              {!v.required && " · Optional"}
                            </p>
                          </TD>
                        )}
                        {l ? (
                          <>
                            <TD>{ages(l)}</TD>
                            <TD>{limitText(l, v.unit)}</TD>
                            <TD className="text-muted">{l.note || "—"}</TD>
                          </>
                        ) : (
                          <TD colSpan={3} className="text-subtle">
                            No limits set
                          </TD>
                        )}
                      </TR>
                    ));
                  })}
                </TBody>
              </Table>
            ) : (
              <None />
            )}
          </Part>

          <Part title="Preparation instructions">
            {preparation ? (
              <p className="whitespace-pre-line">{preparation}</p>
            ) : (
              <None />
            )}
          </Part>

          <Part title="Report template">
            <p className="font-medium">{report.heading || "No heading"}</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {reportParts(report)
                .filter((p) => p.isOn)
                .map((p) => {
                  const text = partText(p, report);
                  return (
                    <li key={p.id}>
                      {partName(p)}
                      {text && (
                        <p className="whitespace-pre-line text-muted">{text}</p>
                      )}
                    </li>
                  );
                })}
            </ol>
            {hasPart(report, "impression") && report.phrases.length > 0 && (
              <>
                <p className="mt-2 text-muted">
                  Sentences the doctor can choose:
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  {report.phrases.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-2 text-muted">
              {report.resultRequired
                ? "The doctor must choose normal or abnormal before signing."
                : hasPart(report, "impression")
                  ? "The doctor may leave out normal or abnormal, but must then write an impression."
                  : "The doctor must choose normal or abnormal before signing, because the report leaves out the impression."}
            </p>
          </Part>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Part({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-2 border-b border-hairline pb-1 text-[13px] font-semibold text-ink">
        {title}
      </h3>
      {children}
    </section>
  );
}
const None = () => <p className="text-subtle">None</p>;

function Answer({ question: q }: { question: Question }) {
  const name = `preview-${q.id}`;
  if (q.type === "yes_no")
    return (
      <>
        <YesNo name={name} value="" onChange={nothing} disabled />
        {q.explainWhenYes && (
          <p className="mt-1 text-[12px] text-subtle">
            Yes asks for an explanation: {q.explainPrompt || "Please describe"}
          </p>
        )}
      </>
    );
  if (q.type === "text") return <p className="text-subtle">Free text</p>;
  if (q.type === "multi_choice")
    return (
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px]">
        {q.options?.map((o, i) => (
          <label key={i} className="inline-flex items-center gap-1.5">
            <input type="checkbox" disabled className="size-3.5" /> {o}
          </label>
        ))}
      </div>
    );
  return (
    <RadioGroup
      name={name}
      value=""
      onChange={nothing}
      disabled
      options={[...new Set(q.options)].map((o) => ({ value: o, label: o }))}
    />
  );
}
