"use client";

import * as React from "react";
import { Download, FileText, Printer } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { toast } from "sonner";
import type { Order, OrderDocument, OrderTest, QuestionnaireResponse, Signature } from "@/types/domain";
import { Letterhead } from "@/components/layout/Logo";
import { SignatureView } from "@/components/shared/SignaturePad";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { medicalHistorySet } from "@/mockData";
import { useLookups } from "@/lib/lookups";
import { patientName } from "@/lib/selectors";
import { fmtStamp, fmtUS } from "@/lib/dates";
import { formatCurrency } from "@/lib/utils";

/** Patient Information grid used on every generated document. */
export function PatientInfoGrid({ order }: { order: Order }) {
  const L = useLookups();
  const p = L.patientOf(order);
  const tech = L.technician(order.appointment?.technicianId);
  const rows: [string, React.ReactNode][] = [
    ["Patient name", patientName(p)],
    ["Practice", L.practice(order.practiceId)?.name],
    ["DOB", p ? fmtUS(p.dob) : "—"],
    ["Provider", L.provider(order.referringProviderId)?.name],
    ["Gender", p?.sex === "F" ? "Female" : p?.sex === "M" ? "Male" : "Not stated"],
    ["Technician", tech?.name ?? "Not assigned"],
  ];
  return (
    <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-4">
      <h3 className="mb-3 text-[14px] font-semibold">Patient Information</h3>
      <dl className="grid gap-x-8 gap-y-2 text-[12.5px] sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-3">
            <dt className="w-24 shrink-0 font-medium">{k}</dt>
            <dd>{v ?? "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function answerText(resp: QuestionnaireResponse | undefined, qid: string) {
  const a = resp?.answers.find((x) => x.questionId === qid);
  if (!a || !a.value) return null;
  return { value: a.value === "yes" ? "Yes" : a.value === "no" ? "No" : a.value.split("|").join(", "), explanation: a.explanation };
}

/** Read-only medical history answers. */
export function MedicalHistoryAnswers({ resp }: { resp?: QuestionnaireResponse }) {
  const visible = medicalHistorySet.questions.filter((q) => !q.showIf || resp?.answers.find((a) => a.questionId === q.showIf!.questionId)?.value === q.showIf.value);
  return (
    <ol className="space-y-3 text-[12.5px]">
      {visible.map((q, i) => {
        const a = answerText(resp, q.id);
        return (
          <li key={q.id}>
            <p className="font-medium">
              {i + 1}. {q.prompt}
            </p>
            <p className={a ? "mt-0.5 text-ink" : "mt-0.5 italic text-subtle"}>{a?.value ?? "Not answered"}</p>
            {a?.explanation && <p className="mt-0.5 text-muted">“{a.explanation}”</p>}
          </li>
        );
      })}
    </ol>
  );
}

export function SignatureRow({ signatures }: { signatures?: Signature[] }) {
  if (!signatures?.length) return <p className="text-[12px] italic text-subtle">Not signed yet.</p>;
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      {signatures.map((s) => (
        <div key={s.id} className="rounded-md border border-hairline px-3 py-2">
          <SignatureView name={s.signerName} image={s.image} caption={s.signerRole === "patient" ? "Patient Signature" : s.signerRole === "technician" ? "Technician Signature" : "Doctor Signature"} />
          <p className="mt-1 text-center text-[10.5px] text-subtle">
            {s.signerName} · {fmtStamp(s.signedAt)}
          </p>
        </div>
      ))}
    </div>
  );
}

function DocSheet({ children }: { children: React.ReactNode }) {
  return <div className="space-y-4 rounded-md bg-canvas p-4">{children}</div>;
}

export function MedicalHistoryDoc({ order }: { order: Order }) {
  const resp = order.results?.medicalHistory ?? order.medicalHistoryDraft;
  const sigs = order.results?.testingInfoSignatures?.length ? order.results.testingInfoSignatures : order.historySignatures;
  return (
    <DocSheet>
      <Letterhead title="Medical History Information" />
      <PatientInfoGrid order={order} />
      <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-4">
        <MedicalHistoryAnswers resp={resp} />
      </section>
      <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-4">
        <h3 className="mb-3 text-[14px] font-semibold">Signature</h3>
        <SignatureRow signatures={sigs} />
      </section>
    </DocSheet>
  );
}

export function PatientOrderDoc({ order }: { order: Order }) {
  const L = useLookups();
  return (
    <DocSheet>
      <Letterhead title="Patient Testing Information" />
      <PatientInfoGrid order={order} />
      <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-4">
        <ul className="space-y-3 text-[12.5px]">
          {order.tests.map((t) => {
            const tt = L.test(t.testId)!;
            return (
              <li key={t.id}>
                <p className="font-medium">{tt.testingPrompt}</p>
                <p className={t.status === "declined" ? "text-accent" : "text-ink"}>
                  {t.status === "performed" ? "Yes" : t.status === "declined" ? "No" : t.status === "skipped" ? "Skipped" : "Not recorded"}
                </p>
                {t.notes && <p className="text-muted">{t.notes}</p>}
                {t.declination && (
                  <p className="text-muted">
                    {t.declination.reason}. {t.declination.explanation}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-4">
        <h3 className="mb-3 text-[14px] font-semibold">Signature</h3>
        <SignatureRow signatures={order.testingSignatures ?? order.results?.testingInfoSignatures} />
      </section>
    </DocSheet>
  );
}

export function DeclinationDoc({ order, test }: { order: Order; test: OrderTest }) {
  const L = useLookups();
  const tt = L.test(test.testId)!;
  return (
    <DocSheet>
      <Letterhead title="Declination Report" />
      <PatientInfoGrid order={order} />
      <section className="space-y-2 rounded-card border border-line-soft bg-surface shadow-card px-5 py-4 text-[12.5px]">
        <p>
          <span className="font-medium">Test:</span> {tt.cpt} - {tt.name}
        </p>
        <p>
          <span className="font-medium">Reason:</span> {test.declination?.reason ?? "—"}
        </p>
        <p>
          <span className="font-medium">Explanation:</span> {test.declination?.explanation || "—"}
        </p>
        <p className="text-muted">I understand that declining this test may limit the information available to my doctor.</p>
      </section>
      <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-4">
        <SignatureRow signatures={test.declination ? [test.declination.signature] : undefined} />
      </section>
    </DocSheet>
  );
}

export function SuperbillDoc({ order }: { order: Order }) {
  const L = useLookups();
  const practice = L.practice(order.practiceId);
  const performed = order.tests.filter((t) => t.status === "performed");
  const lines = performed.map((t) => ({ t: L.test(t.testId)!, fee: practice?.customPanel.find((c) => c.testId === t.testId)?.price ?? 0 }));
  const total = lines.reduce((s, l) => s + l.fee, 0);
  return (
    <DocSheet>
      <Letterhead title="Superbill" />
      <PatientInfoGrid order={order} />
      <section className="rounded-card border border-line-soft bg-surface shadow-card">
        <Table>
          <THead>
            <TR>
              <TH>Date of service</TH>
              <TH>CPT</TH>
              <TH>Description</TH>
              <TH className="text-right">Fee</TH>
            </TR>
          </THead>
          <TBody>
            {lines.map(({ t, fee }) => (
              <TR key={t.id}>
                <TD className="num">{fmtUS(order.appointment?.date)}</TD>
                <TD className="num">{t.cpt}</TD>
                <TD>{t.name}</TD>
                <TD className="num text-right">{formatCurrency(fee)}</TD>
              </TR>
            ))}
            {lines.length === 0 && (
              <TR>
                <TD colSpan={4}>
                  <EmptyState compact icon={FileText} title="No performed tests yet" body="Tests appear here once a technician records them." />
                </TD>
              </TR>
            )}
            <TR>
              <TD colSpan={3} className="text-right font-semibold">
                Total
              </TD>
              <TD className="num text-right font-semibold">{formatCurrency(total)}</TD>
            </TR>
          </TBody>
        </Table>
        <div className="border-t border-hairline px-5 py-3 text-[12px]">
          <span className="font-medium">Diagnosis codes:</span> {order.diagnosisCodes.map((c) => `${c.code} ${c.description}`).join("; ") || "—"}
        </div>
      </section>
    </DocSheet>
  );
}

export function FinalReportDoc({ order }: { order: Order }) {
  const r = order.report;
  const nn = (v: string) => (v === "normal" ? "Normal" : v === "abnormal" ? "Abnormal" : "—");
  const rows: [string, string][] = r
    ? [
        ["Medical History", r.medicalHistory],
        ["Cervical Screening Test (CST) Impression", [r.cstOption, r.cstImpression].filter(Boolean).join(". ")],
        ["Cervical Screening Test (CST)", nn(r.cstResult)],
        ["Clinical Test of Sensory Interaction on Balance", r.ctsibInterpretation ? nn(r.ctsibResult) : "Not interpreted"],
        ["Tympanometry", r.tympInterpretation ? nn(r.tympResult) : "Not interpreted"],
        ["Otoacoustic Emission", r.oaeInterpretation ? "Interpreted" : "Not interpreted"],
        ["Auditory Brain Response", r.abrInterpretation ? nn(r.abrResult) : "Not interpreted"],
        ["oVEMP", nn(r.ovempResult)],
        ["Right Amplitude", r.rightAmplitude],
        ["Left Amplitude", r.leftAmplitude],
        ["Electrocochleography Impression", r.ecochgImpression],
        ["Recommendation", r.recommendation],
      ]
    : [];
  return (
    <DocSheet>
      <Letterhead title="Final Report" />
      <PatientInfoGrid order={order} />
      <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-4">
        <dl className="space-y-2.5 text-[12.5px]">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="font-medium">{k}</dt>
              <dd className="text-muted">{v || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>
      {r?.signature && (
        <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-4">
          <SignatureRow signatures={[r.signature]} />
        </section>
      )}
    </DocSheet>
  );
}

function ScannedDoc({ doc }: { doc: OrderDocument }) {
  return (
    <div className="rounded-md bg-[#525659] p-6">
      <div className="theme-light mx-auto max-w-md space-y-3 bg-white p-8 shadow-lg">
        <p className="text-center text-[12px] font-semibold uppercase tracking-wide text-subtle">{doc.kind.replace(/_/g, " ")}</p>
        {Array.from({ length: 14 }, (_, i) => (
          <div key={i} className="h-2 rounded bg-slate-200" style={{ width: `${55 + ((i * 37) % 45)}%` }} />
        ))}
        <p className="pt-4 text-center text-[11px] text-subtle">Scanned copy: {doc.fileName}</p>
      </div>
    </div>
  );
}

export function renderDocument(order: Order, doc: OrderDocument) {
  switch (doc.kind) {
    case "testing_information":
      return <MedicalHistoryDoc order={order} />;
    case "superbill":
      return <SuperbillDoc order={order} />;
    case "final_report":
      return <FinalReportDoc order={order} />;
    case "declination_report": {
      const t = order.tests.find((x) => x.status === "declined" || x.status === "skipped") ?? order.tests[0];
      return <DeclinationDoc order={order} test={t} />;
    }
    default:
      return <ScannedDoc doc={doc} />;
  }
}

/** Modal document viewer with download and print. */
export function DocPreviewDialog({ order, doc, onClose, title }: { order: Order; doc: OrderDocument | null; onClose: () => void; title?: string }) {
  return (
    <Dialog open={!!doc} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        title={title ?? doc?.fileName ?? "Document"}
        size="wide"
        footer={
          <>
            <Button variant="outline" onClick={() => toast.info("Sent to printer (demo)")}>
              <Printer className="!size-3.5" /> Print
            </Button>
            <Button variant="outline" onClick={() => toast.success("Downloaded", { description: doc?.fileName })}>
              <Download className="!size-3.5" /> Download
            </Button>
            <Button onClick={onClose}>Close</Button>
          </>
        }
      >
        {doc && renderDocument(order, doc)}
      </DialogContent>
    </Dialog>
  );
}

export const DOC_LABEL: Record<OrderDocument["kind"], string> = {
  demographics: "Demographics",
  insurance_card: "Insurance card",
  hearing_test: "Hearing test",
  office_notes: "Office notes",
  referral: "Referral",
  testing_information: "Medical history",
  declination_report: "Declination report",
  superbill: "Superbill",
  final_report: "Final report",
};
