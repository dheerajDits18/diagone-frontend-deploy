"use client";
import { navigateTo } from "@/context/Router";


import * as React from "react";
import { Ban, Eye, FileText } from "lucide-react";
import { toast } from "sonner";
import type { Order, OrderTest, QuestionnaireResponse, Signature } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { Letterhead } from "@/components/layout/Logo";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Banner } from "@/components/shared/Section";
import { Field, RadioGroup, YesNo } from "@/components/shared/Form";
import { SignaturePad } from "@/components/shared/SignaturePad";
import { FileDrop, FileList } from "@/components/shared/FileDrop";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { LineTabs } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MedicalHistoryDoc, PatientInfoGrid, PatientOrderDoc, DeclinationDoc, SuperbillDoc } from "@/features/orders/Documents";
import { TEST_TAB_KEY } from "@/features/orders/OrderDetail";
import { declineReasons, medicalHistorySet } from "@/mockData";
import { useLookups } from "@/lib/lookups";
import { patientName } from "@/lib/selectors";
import { demoNowStamp, fmtStamp } from "@/lib/dates";
import { cn, contentHash, uid } from "@/lib/utils";

type Tab = "history" | "order" | "document";
type Answers = Record<string, { value: string; explanation?: string }>;
const EXCLUSIVE = ["Does not apply", "None of the above", "I do not have imbalance"];

function makeSig(name: string, role: Signature["signerRole"], image: string, payload: string): Signature {
  return { id: uid("sig"), signerName: name, signerRole: role, image, signedAt: demoNowStamp(), device: "Diagone tablet AUS-S-03", contentHash: contentHash(payload) };
}

export function TestResult({ order }: { order: Order }) {
  const { def } = useAuth();
  const data = useData();
  const L = useLookups();
  const patient = L.patientOf(order);
  const pName = patientName(patient);
  const submitted = !!order.results?.submittedAt;
  const started = React.useRef(false);

  const [tab, setTab] = React.useState<Tab>(() => {
    if (typeof window === "undefined") return "history";
    const t = window.sessionStorage.getItem(TEST_TAB_KEY) as Tab | null;
    window.sessionStorage.removeItem(TEST_TAB_KEY);
    return t ?? "history";
  });
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [docPreview, setDocPreview] = React.useState<React.ReactNode>(null);

  React.useEffect(() => {
    if (!started.current && order.status === "scheduled") {
      started.current = true;
      data.startSession(order.id);
      toast.info("Session started", { description: "Patient checked in." });
    }
  }, [order.status, order.id, data]);

  const historyDone = !!order.medicalHistoryDraft && (order.historySignatures?.length ?? 0) >= 2;
  const orderDone = order.tests.every((t) => t.status !== "pending") && (order.testingSignatures?.length ?? 0) >= 2;
  const performed = order.tests.filter((t) => t.status === "performed");
  const docsDone = orderDone && performed.every((t) => t.resultFiles.length > 0);

  const trySubmit = () => {
    if (!historyDone) {
      setTab("history");
      return toast.error("Complete and save the medical history first", { description: "Every question and both signatures are required." });
    }
    if (!orderDone) {
      setTab("order");
      return toast.error("Record every test and sign the testing information");
    }
    if (!docsDone) {
      setTab("document");
      return toast.error("Upload results for every performed test");
    }
    setPreviewOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Test Result"
        crumbs={[{ label: "Orders", to: "orders" }, { label: pName, to: `order-${order.id}` }, { label: "Test Result" }]}
        tabs={
          <LineTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "history", label: "History", done: historyDone },
              { value: "order", label: "Order", done: orderDone },
              { value: "document", label: "Document", done: docsDone },
            ]}
          />
        }
        actions={
          submitted ? (
            <Button variant="outline" onClick={() => (navigateTo(`order-${order.id}`))}>
              Back to order
            </Button>
          ) : (
            <Button onClick={trySubmit}>Submit</Button>
          )
        }
      />
      <PageBody className="mx-auto max-w-4xl">
        {submitted && (
          <Banner tone="success" title="Results submitted">
            Submitted by {order.results!.submittedBy} on {fmtStamp(order.results!.submittedAt)}. The documents are locked; the doctor has been notified.
          </Banner>
        )}
        {tab === "history" && <HistoryTab order={order} readOnly={submitted} patientName={pName} techName={def.persona.name} onPreview={() => setDocPreview(<MedicalHistoryDoc order={order} />)} onSaved={() => setTab("order")} />}
        {tab === "order" && <OrderTab order={order} readOnly={submitted} patientName={pName} techName={def.persona.name} onPreview={() => setDocPreview(<PatientOrderDoc order={order} />)} onSaved={() => setTab("document")} />}
        {tab === "document" && <DocumentTab order={order} readOnly={submitted} />}
      </PageBody>

      <Dialog open={!!docPreview} onOpenChange={(v) => !v && setDocPreview(null)}>
        <DialogContent title="Preview" className="max-w-3xl" footer={<Button onClick={() => setDocPreview(null)}>Close</Button>}>
          {docPreview}
        </DialogContent>
      </Dialog>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent
          title="Preview"
          description="Check every document before submitting. Signed documents lock on submit."
          className="max-w-xl"
          footer={
            <>
              <Button variant="outline" onClick={() => setPreviewOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  data.submitResults(order.id, order.testingSignatures ?? []);
                  setPreviewOpen(false);
                  toast.success("Results submitted", { description: "The doctor has been notified to finalize the report." });
                  navigateTo(`order-${order.id}`);
                }}
              >
                Confirm Submit
              </Button>
            </>
          }
        >
          <ul className="divide-y divide-hairline text-[12.5px]">
            <PreviewRow label="Medical History Information" onClick={() => setDocPreview(<MedicalHistoryDoc order={order} />)} />
            <PreviewRow label={`Patient Order (${performed.length}/${order.tests.length} test completed)`} onClick={() => setDocPreview(<PatientOrderDoc order={order} />)} />
            {order.tests
              .filter((t) => t.status === "declined")
              .map((t) => (
                <PreviewRow key={t.id} label={`Declination report (${L.test(t.testId)?.cpt} - ${L.test(t.testId)?.name})`} onClick={() => setDocPreview(<DeclinationDoc order={order} test={t} />)} />
              ))}
            <PreviewRow label="Superbill" onClick={() => setDocPreview(<SuperbillDoc order={order} />)} />
            <li className="py-2.5">
              <p className="font-medium">Document</p>
              <ol className="mt-1 space-y-1">
                {performed.map((t, i) => (
                  <li key={t.id}>
                    <span className="text-subtle">
                      {i + 1}. {L.test(t.testId)?.code}
                    </span>{" "}
                    {t.resultFiles.map((f) => f.fileName).join(", ")}
                  </li>
                ))}
              </ol>
            </li>
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PreviewRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <FileText className="size-4 text-primary" />
      <span className="flex-1">{label}</span>
      <Button size="sm" variant="outline-primary" onClick={onClick}>
        <Eye className="!size-3.5" /> Preview
      </Button>
    </li>
  );
}

/* ------------------------------------------------------------------------ */

function HistoryTab({ order, readOnly, patientName, techName, onPreview, onSaved }: { order: Order; readOnly: boolean; patientName: string; techName: string; onPreview: () => void; onSaved: () => void }) {
  const { def } = useAuth();
  const data = useData();
  const initial = order.medicalHistoryDraft ?? order.results?.medicalHistory;
  const [answers, setAnswers] = React.useState<Answers>(() => Object.fromEntries((initial?.answers ?? []).map((a) => [a.questionId, { value: a.value, explanation: a.explanation }])));
  const [patientSig, setPatientSig] = React.useState<string | null>(order.historySignatures?.find((s) => s.signerRole === "patient")?.image ?? null);
  const [techSig, setTechSig] = React.useState<string | null>(order.historySignatures?.find((s) => s.signerRole === "technician")?.image ?? null);
  const [tried, setTried] = React.useState(false);

  const visible = medicalHistorySet.questions.filter((q) => !q.showIf || answers[q.showIf.questionId]?.value === q.showIf.value);
  const missing = visible.filter((q) => q.required && (!answers[q.id]?.value || (q.explainWhenYes && answers[q.id]?.value === "yes" && !answers[q.id]?.explanation?.trim())));
  const set = (id: string, v: Partial<{ value: string; explanation: string }>) => setAnswers((a) => ({ ...a, [id]: { ...a[id], value: v.value ?? a[id]?.value ?? "", explanation: v.explanation ?? a[id]?.explanation } }));
  const toggleMulti = (id: string, opt: string, on: boolean) => {
    const cur = (answers[id]?.value ?? "").split("|").filter(Boolean);
    let next = on ? [...cur, opt] : cur.filter((x) => x !== opt);
    if (on && EXCLUSIVE.includes(opt)) next = [opt];
    else if (on) next = next.filter((x) => !EXCLUSIVE.includes(x));
    set(id, { value: next.join("|") });
  };

  const save = () => {
    setTried(true);
    if (missing.length) return toast.error(`${missing.length} question(s) need an answer`, { description: missing[0].prompt });
    if (!patientSig || !techSig) return toast.error("Patient and technician signatures are required");
    const response: QuestionnaireResponse = {
      questionSetId: medicalHistorySet.id,
      questionSetVersion: medicalHistorySet.version,
      answeredBy: def.persona.technicianId ?? "",
      answeredAt: demoNowStamp(),
      answers: visible.map((q) => ({ questionId: q.id, value: answers[q.id]?.value ?? "", explanation: answers[q.id]?.explanation })),
    };
    const payload = JSON.stringify(response.answers);
    data.saveHistoryDraft(order.id, response, [makeSig(patientName, "patient", patientSig, payload), makeSig(techName, "technician", techSig, payload)]);
    toast.success("Medical history saved", { description: "Next: record each test on the Order tab." });
    onSaved();
  };

  return (
    <div className="space-y-4">
      <Letterhead title="Medical History Information" />
      <PatientInfoGrid order={order} />
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">Medical History Information</h3>
          <Button size="sm" variant="outline-primary" onClick={onPreview}>
            View PDF
          </Button>
        </div>
        <ol className="space-y-5">
          {visible.map((q, i) => {
            const a = answers[q.id];
            const bad = tried && missing.includes(q);
            return (
              <li key={q.id} className={cn("rounded-md", bad && "bg-rose-50/60 p-2 ring-1 ring-rose-200")}>
                <p className="mb-2 text-[13px] font-medium">
                  {i + 1}. {q.prompt}
                </p>
                {q.type === "yes_no" && <YesNo name={q.id} value={a?.value ?? ""} onChange={(v) => set(q.id, { value: v })} disabled={readOnly} />}
                {q.type === "single_choice" && <RadioGroup name={q.id} value={a?.value ?? ""} onChange={(v) => set(q.id, { value: v })} options={q.options!.map((o) => ({ value: o, label: o }))} disabled={readOnly} />}
                {q.type === "multi_choice" && (
                  <div className="grid gap-x-5 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {q.options!.map((o) => (
                      <label key={o} className="flex items-center gap-2 text-[12.5px]">
                        <input type="checkbox" disabled={readOnly} checked={(a?.value ?? "").split("|").includes(o)} onChange={(e) => toggleMulti(q.id, o, e.target.checked)} className="size-3.5 accent-[#0b6a9a]" />
                        {o}
                      </label>
                    ))}
                  </div>
                )}
                {q.explainWhenYes && a?.value === "yes" && (
                  <Textarea className="mt-2" rows={2} disabled={readOnly} placeholder={q.explainPrompt ?? "Please describe"} value={a.explanation ?? ""} onChange={(e) => set(q.id, { explanation: e.target.value })} />
                )}
                {bad && <p className="mt-1 text-[11.5px] text-rose-700">This question needs an answer.</p>}
              </li>
            );
          })}
        </ol>
      </section>
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <h3 className="mb-3 text-[14px] font-semibold">Signature</h3>
        <div className="grid gap-5 md:grid-cols-2">
          <SignaturePad label="Patient Signature" signerName={patientName} value={patientSig} onChange={setPatientSig} disabled={readOnly} invalid={tried && !patientSig} />
          <SignaturePad label="Technician Signature" signerName={techName} value={techSig} onChange={setTechSig} disabled={readOnly} invalid={tried && !techSig} />
        </div>
      </section>
      {!readOnly && (
        <div className="flex justify-end">
          <Button onClick={save}>Save</Button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------ */

interface TestDraft {
  answer: "yes" | "no" | "";
  notes: string;
  reason: string;
  explanation: string;
  sig: string | null;
}

function OrderTab({ order, readOnly, patientName, techName, onPreview, onSaved }: { order: Order; readOnly: boolean; patientName: string; techName: string; onPreview: () => void; onSaved: () => void }) {
  const data = useData();
  const L = useLookups();
  const [drafts, setDrafts] = React.useState<Record<string, TestDraft>>(() =>
    Object.fromEntries(
      order.tests.map((t) => [
        t.id,
        {
          answer: t.status === "performed" ? "yes" : t.status === "declined" || t.status === "skipped" ? "no" : "",
          notes: t.notes,
          reason: t.declination?.reason ?? declineReasons[0],
          explanation: t.declination?.explanation ?? "",
          sig: t.declination?.signature.image ?? null,
        },
      ]),
    ),
  );
  const [patientSig, setPatientSig] = React.useState<string | null>(order.testingSignatures?.find((s) => s.signerRole === "patient")?.image ?? null);
  const [techSig, setTechSig] = React.useState<string | null>(order.testingSignatures?.find((s) => s.signerRole === "technician")?.image ?? null);
  const [tried, setTried] = React.useState(false);
  const upd = (id: string, v: Partial<TestDraft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...v } }));

  const problems = (t: OrderTest) => {
    const d = drafts[t.id];
    if (!d.answer) return "Choose Yes or No.";
    if (d.answer === "no" && !d.explanation.trim()) return "Add an explanation for the declination.";
    if (d.answer === "no" && !d.sig) return "The patient must sign the declination.";
    return null;
  };

  const save = () => {
    setTried(true);
    const bad = order.tests.find((t) => problems(t));
    if (bad) return toast.error(`${L.test(bad.testId)?.code}: ${problems(bad)}`);
    if (!patientSig || !techSig) return toast.error("Patient and technician signatures are required");
    for (const t of order.tests) {
      const d = drafts[t.id];
      if (d.answer === "yes") data.setTestOutcome(order.id, t.id, "performed", d.notes);
      else data.setTestOutcome(order.id, t.id, "declined", d.notes, { reason: d.reason, explanation: d.explanation, signature: makeSig(patientName, "patient", d.sig!, `${t.id}|${d.reason}|${d.explanation}`) });
    }
    const payload = JSON.stringify(drafts);
    data.saveTestingSignatures(order.id, [makeSig(patientName, "patient", patientSig, payload), makeSig(techName, "technician", techSig, payload)]);
    toast.success("Patient testing information saved", { description: "Next: upload the result files." });
    onSaved();
  };

  return (
    <div className="space-y-4">
      <Letterhead title="Patient Testing Information" />
      <PatientInfoGrid order={order} />
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">Patient Testing Information</h3>
          <Button size="sm" variant="outline-primary" onClick={onPreview}>
            Preview
          </Button>
        </div>
        <ul className="space-y-5">
          {order.tests.map((t) => {
            const tt = L.test(t.testId)!;
            const d = drafts[t.id];
            const err = tried ? problems(t) : null;
            return (
              <li key={t.id} className={cn("rounded-md", err && "bg-rose-50/60 p-2 ring-1 ring-rose-200")}>
                <p className="mb-2 text-[13px] font-medium">{tt.testingPrompt}</p>
                <YesNo name={`t_${t.id}`} value={d.answer} onChange={(v) => upd(t.id, { answer: v })} disabled={readOnly} />
                {d.answer === "yes" && (
                  <Field label={`${tt.code} notes`} optional className="mt-3">
                    <Textarea rows={2} disabled={readOnly} value={d.notes} onChange={(e) => upd(t.id, { notes: e.target.value })} placeholder="Anything the doctor should know about this test" />
                  </Field>
                )}
                {d.answer === "no" && (
                  <div className="mt-3 space-y-3 rounded-md border border-hairline bg-slate-50/60 p-3">
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-accent">Declination report</p>
                    <Field label="Reason">
                      <Select value={d.reason} onValueChange={(v) => upd(t.id, { reason: v })} disabled={readOnly}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {declineReasons.map((r) => (
                            <SelectItem key={r} value={r}>
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Explanation">
                      <Textarea rows={2} disabled={readOnly} value={d.explanation} onChange={(e) => upd(t.id, { explanation: e.target.value })} placeholder="What happened, in the patient's words if possible" />
                    </Field>
                    <SignaturePad label="Signature (patient)" signerName={patientName} value={d.sig} onChange={(v) => upd(t.id, { sig: v })} disabled={readOnly} />
                  </div>
                )}
                {err && <p className="mt-1 text-[11.5px] text-rose-700">{err}</p>}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <h3 className="mb-3 text-[14px] font-semibold">Signature</h3>
        <div className="grid gap-5 md:grid-cols-2">
          <SignaturePad label="Patient Signature" signerName={patientName} value={patientSig} onChange={setPatientSig} disabled={readOnly} invalid={tried && !patientSig} />
          <SignaturePad label="Technician Signature" signerName={techName} value={techSig} onChange={setTechSig} disabled={readOnly} invalid={tried && !techSig} />
        </div>
      </section>
      {!readOnly && (
        <div className="flex justify-end">
          <Button onClick={save}>Save</Button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function DocumentTab({ order, readOnly }: { order: Order; readOnly: boolean }) {
  const { def } = useAuth();
  const data = useData();
  const L = useLookups();
  const pending = order.tests.some((t) => t.status === "pending");
  const performed = order.tests.filter((t) => t.status === "performed");
  return (
    <div className="space-y-4">
      <PatientInfoGrid order={order} />
      {pending ? (
        <section className="flex flex-col items-center gap-2 rounded-md border border-hairline bg-surface px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-rose-50 text-accent">
            <Ban className="size-7" />
          </span>
          <p className="text-[15px] font-semibold">Not allow!</p>
          <p className="max-w-sm text-[12.5px] text-subtle">Please perform all the tests before attaching documents. Record each test as performed or declined on the Order tab.</p>
        </section>
      ) : (
        <section className="rounded-md border border-hairline bg-surface px-5 py-4">
          <h3 className="mb-4 text-[14px] font-semibold">Upload Document</h3>
          {performed.length === 0 && <p className="text-[12.5px] text-subtle">Every test was declined, so there are no result files to upload.</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {performed.map((t, i) => {
              const tt = L.test(t.testId)!;
              return (
                <div key={t.id}>
                  <p className="mb-2 text-[13px] font-medium">
                    {i + 1}. {tt.code.toUpperCase()}
                    {t.resultFiles.length === 0 && <span className="ml-2 text-[11px] font-normal text-accent">Required</span>}
                  </p>
                  {!readOnly && (
                    <FileDrop
                      compact
                      sampleName={`${tt.code}_${order.id}_result.pdf`}
                      onFile={(f) => {
                        data.addResultFile(order.id, t.id, { id: uid("rf"), fileName: f.name, sizeKb: f.sizeKb, uploadedAt: demoNowStamp(), uploadedBy: def.persona.name });
                        toast.success("Result uploaded", { description: f.name });
                      }}
                    />
                  )}
                  <FileList files={t.resultFiles.map((f) => ({ id: f.id, name: f.fileName }))} onRemove={readOnly ? undefined : (id) => data.removeResultFile(order.id, t.id, id)} onOpen={(id) => toast.info(t.resultFiles.find((f) => f.id === id)?.fileName ?? "", { description: "Opened in a new tab (demo)." })} />
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
