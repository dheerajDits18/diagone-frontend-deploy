"use client";

import * as React from "react";
import { FileText } from "lucide-react";
import type { Signature } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { LineTabs } from "@/components/ui/tabs";
import { resultFileUrl } from "@/lib/orders-api";
import { fmtStamp } from "@/lib/dates";

function SignatureRow({ signatures }: { signatures?: Signature[] }) {
  if (!signatures?.length) return null;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {signatures.map((s) => (
        <li
          key={s.id}
          className="rounded-md border border-hairline px-3 py-2 text-center text-[12px]"
        >
          {s.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={s.image}
              alt={`Signature of ${s.signerName}`}
              className="mx-auto h-12 object-contain"
            />
          )}
          <p className="font-medium">{s.signerName}</p>
          <p className="text-subtle">{fmtStamp(s.signedAt)}</p>
        </li>
      ))}
    </ul>
  );
}

/** The patient's saved answers, with each question's text from the order's own form. */
function HistoryAnswers({ order }: { order: ApiOrder }) {
  const resp = order.results?.medicalHistory ?? order.medicalHistoryDraft;
  if (!resp)
    return (
      <p className="text-[12.5px] text-subtle">
        No medical history was recorded.
      </p>
    );
  return (
    <ol className="space-y-2.5 text-[12.5px]">
      {resp.answers.map((a, i) => (
        <li key={a.questionId}>
          <p className="font-medium">
            {i + 1}.{" "}
            {order.historyForm?.questions.find((q) => q.id === a.questionId)
              ?.prompt ?? a.questionId}
          </p>
          <p className="text-muted">
            {a.value.split("|").join(", ") || "—"}
            {a.explanation ? `: ${a.explanation}` : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** What the patient answered and the technician recorded, beside the doctor's form. */
export function PatientRecord({ order }: { order: ApiOrder }) {
  const [rightTab, setRightTab] = React.useState<
    "history" | "order" | "document"
  >("history");
  return (
    <section className="rounded-card border border-line-soft bg-surface shadow-card">
      <div className="flex flex-wrap items-center gap-3 border-b border-hairline px-5 pt-2">
        <h2 className="text-[15px] font-semibold">Patient Test Result</h2>
        <div className="ml-auto">
          <LineTabs
            value={rightTab}
            onChange={setRightTab}
            tabs={[
              { value: "history", label: "History" },
              { value: "order", label: "Order" },
              { value: "document", label: "Document" },
            ]}
          />
        </div>
      </div>
      <div className="space-y-4 px-5 py-4">
        {rightTab === "history" && (
          <>
            <HistoryAnswers order={order} />
            <SignatureRow signatures={order.historySignatures} />
          </>
        )}
        {rightTab === "order" && (
          <>
            <ul className="space-y-3 text-[12.5px]">
              {order.tests.map((x) => {
                const tt = x.test;
                return (
                  <li key={x.id}>
                    <p className="font-medium">{tt.testingPrompt}</p>
                    <p
                      className={x.status === "performed" ? "" : "text-accent"}
                    >
                      {x.status === "performed"
                        ? "Yes"
                        : x.status === "pending"
                          ? "Not recorded"
                          : "No"}
                    </p>
                    {x.notes && <p className="text-muted">{x.notes}</p>}
                    {x.declination && (
                      <p className="text-muted">
                        {x.declination.reason}. {x.declination.explanation}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
            <SignatureRow
              signatures={
                order.testingSignatures ?? order.results?.testingInfoSignatures
              }
            />
          </>
        )}
        {rightTab === "document" && (
          <ul className="space-y-3 text-[12.5px]">
            {order.tests.map((x, i) => (
              <li key={x.id}>
                <p className="font-medium">
                  {i + 1}. {x.test.name}
                </p>
                {x.resultFiles.length ? (
                  x.resultFiles.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="flex items-center gap-1.5 text-primary hover:underline"
                      onClick={() =>
                        window.open(
                          resultFileUrl(order.id, x.id, f.id),
                          "_blank",
                          "noopener",
                        )
                      }
                    >
                      <FileText className="size-3.5" /> {f.fileName}
                    </button>
                  ))
                ) : (
                  <p className="text-subtle">
                    {x.status === "performed" ? "No files" : "Declined"}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
