"use client";

import * as React from "react";
import { Eye, FileText, Mail, Printer } from "lucide-react";
import { toast } from "sonner";
import type { DiagnosisReport, NormalAbnormal, Order } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Banner, Section } from "@/components/shared/Section";
import { CheckRow, Field, RadioGroup } from "@/components/shared/Form";
import { ActivityFeed } from "@/components/shared/ActivityFeed";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { LineTabs } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FinalReportDoc, MedicalHistoryAnswers, PatientInfoGrid, SignatureRow } from "@/features/orders/Documents";
import { cstOptions } from "@/mockData/tests";
import { useLookups } from "@/lib/lookups";
import { isReportOverdue, patientName } from "@/lib/selectors";
import { demoNowStamp, fmtStamp, fmtUS } from "@/lib/dates";
import { emptyReport } from "@/lib/report";
import { cn, contentHash, uid } from "@/lib/utils";

const NA_OPTIONS: { value: Exclude<NormalAbnormal, "">; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "abnormal", label: "Abnormal" },
];

function Num({ n }: { n: number }) {
  return <span className="mr-1.5 inline-grid size-5 place-items-center rounded-full bg-primary-soft text-[10.5px] font-semibold text-primary">{n}</span>;
}

export function DoctorTestResult({ order }: { order: Order }) {
  const { def } = useAuth();
  const data = useData();
  const L = useLookups();
  const p = L.patientOf(order);
  const finalized = !!order.report?.finalizedAt;
  const [r, setR] = React.useState<DiagnosisReport>(() => ({ ...emptyReport(), ...order.report }));
  const [tried, setTried] = React.useState(false);
  const [preview, setPreview] = React.useState(false);
  const [doc, setDoc] = React.useState(false);
  const [confirmed, setConfirmed] = React.useState(false);
  const [rightTab, setRightTab] = React.useState<"history" | "order" | "document">("history");

  const t = (id: string) => order.tests.find((x) => x.testId === id);
  const note = (id: string) => {
    const x = t(id);
    if (!x) return " (not ordered)";
    if (x.status === "declined" || x.status === "skipped") return ` (Patient declined${x.declination ? `: ${x.declination.explanation || x.declination.reason}` : ""})`;
    return "";
  };

  const errors = {
    medicalHistory: !r.medicalHistory.trim() ? "Medical History can't be blank" : null,
    cstResult: !r.cstResult ? "Select Normal or Abnormal" : null,
    ctsibResult: r.ctsibInterpretation && !r.ctsibResult ? "Select Normal or Abnormal" : null,
    tympResult: r.tympInterpretation && !r.tympResult ? "Select Normal or Abnormal" : null,
    abrResult: r.abrInterpretation && !r.abrResult ? "Select Normal or Abnormal" : null,
    recommendation: !r.recommendation.trim() ? "Recommendation can't be blank" : null,
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  const set = (patch: Partial<DiagnosisReport>) => setR((x) => ({ ...x, ...patch }));
  const dis = finalized;

  const save = () => {
    data.saveDiagnosis(order.id, r);
    toast.success("Diagnosis saved", { description: "Draft saved. Submit when ready to sign." });
  };
  const submit = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return toast.error("Please complete the highlighted fields");
    setConfirmed(false);
    setPreview(true);
  };
  const confirm = () => {
    const sig = { id: uid("sig"), signerName: def.persona.name, signerRole: "doctor" as const, image: null, signedAt: demoNowStamp(), device: "Web portal (MFA)", contentHash: contentHash(JSON.stringify(r)) };
    data.finalizeReport(order.id, { ...r, attested: true }, sig, (channel, ok) => {
      if (ok) toast.success(channel === "email" ? "Report emailed to the practice" : "Report faxed to the practice");
    });
    setPreview(false);
    toast.success("Report Verified", { description: "Signed and published. Sending to the practice by email and fax." });
  };

  const textarea = (k: keyof DiagnosisReport, placeholder: string, err?: string | null) => (
    <Textarea rows={3} disabled={dis} value={String(r[k] ?? "")} onChange={(e) => set({ [k]: e.target.value } as Partial<DiagnosisReport>)} placeholder={placeholder} invalid={!!err} />
  );

  return (
    <div>
      <PageHeader
        title="Test Result"
        crumbs={[{ label: "Orders", to: "orders" }, { label: patientName(p), to: `order-${order.id}` }, { label: "Test Result" }]}
        meta={isReportOverdue(order) ? <Pill tone="rose">Report over due</Pill> : finalized ? <Pill tone="emerald">Result finalized</Pill> : undefined}
        actions={
          finalized ? (
            <Button variant="outline" onClick={() => setDoc(true)}>
              <FileText className="!size-3.5" /> View final report
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={save}>
                Save
              </Button>
              <Button onClick={submit}>Submit</Button>
            </>
          )
        }
      />
      <PageBody>
        {finalized && (
          <Banner tone="success" title={`Signed by ${order.report!.finalizedBy} on ${fmtStamp(order.report!.finalizedAt!)}`}>
            <span className="flex flex-wrap gap-3">
              {order.report!.deliveries.map((d) => (
                <span key={d.id} className="inline-flex items-center gap-1">
                  {d.channel === "email" ? <Mail className="size-3.5" /> : <Printer className="size-3.5" />}
                  {d.destination}: <span className={cn("font-medium", d.status === "delivered" ? "text-emerald-700" : d.status === "failed" ? "text-accent" : "text-amber-700")}>{d.status}</span>
                </span>
              ))}
            </span>
          </Banner>
        )}
        {!finalized && order.results?.dueDate && (
          <p className="text-[12px] text-subtle">
            Results submitted {fmtStamp(order.results.submittedAt)} by {order.results.submittedBy}. Report due {fmtUS(order.results.dueDate)}.
          </p>
        )}
        <PatientInfoGrid order={order} />
        <div className="grid gap-4 xl:grid-cols-2">
          <Section title="Doctor's diagnosis">
            <div className="space-y-5">
              <Field label={<><Num n={1} />Medical History</>} error={E("medicalHistory")}>
                {textarea("medicalHistory", "Summarise the relevant history and symptoms", E("medicalHistory"))}
              </Field>
              <Field label={<><Num n={2} />Cervical Screening Test (CST) Impression</>}>
                <div className="space-y-2">
                  <Select value={r.cstOption} onValueChange={(v) => set({ cstOption: v })} disabled={dis}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select impression" />
                    </SelectTrigger>
                    <SelectContent>
                      {cstOptions.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {textarea("cstImpression", "Additional CST notes")}
                </div>
              </Field>
              <Field label={<><Num n={3} />Cervical Screening Test (CST)</>} error={E("cstResult")}>
                <RadioGroup name="cst" value={r.cstResult} onChange={(v) => set({ cstResult: v })} options={NA_OPTIONS} disabled={dis} />
              </Field>
              <Field label={<><Num n={4} />Clinical Test of Sensory Interaction on Balance Impression<span className="font-normal text-subtle">{note("ctsib")}</span></>}>
                <CheckRow label="Enable Interpretation" checked={r.ctsibInterpretation} onChange={(v) => set({ ctsibInterpretation: v, ctsibResult: v ? r.ctsibResult : "" })} disabled={dis} />
              </Field>
              <Field label={<><Num n={5} />Clinical Test of Sensory Interaction on Balance</>} error={E("ctsibResult")}>
                <RadioGroup name="ctsib" value={r.ctsibResult} onChange={(v) => set({ ctsibResult: v })} options={NA_OPTIONS} disabled={dis || !r.ctsibInterpretation} />
              </Field>
              <Field label={<><Num n={6} />Tympanometry Impression<span className="font-normal text-subtle">{note("tymp")}</span></>}>
                <CheckRow label="Enable Interpretation" checked={r.tympInterpretation} onChange={(v) => set({ tympInterpretation: v, tympResult: v ? r.tympResult : "" })} disabled={dis} />
              </Field>
              <Field label={<><Num n={7} />Tympanometry</>} error={E("tympResult")}>
                <RadioGroup name="tymp" value={r.tympResult} onChange={(v) => set({ tympResult: v })} options={NA_OPTIONS} disabled={dis || !r.tympInterpretation} />
              </Field>
              <Field label={<><Num n={8} />Otoacoustic Emission Impression<span className="font-normal text-subtle">{note("oae")}</span></>}>
                <CheckRow label="Enable Interpretation" checked={r.oaeInterpretation} onChange={(v) => set({ oaeInterpretation: v })} disabled={dis} />
              </Field>
              <Field label={<><Num n={9} />Auditory Brain Response Impression<span className="font-normal text-subtle">{note("abr")}</span></>}>
                <CheckRow label="Enable Interpretation" checked={r.abrInterpretation} onChange={(v) => set({ abrInterpretation: v, abrResult: v ? r.abrResult : "" })} disabled={dis} />
              </Field>
              <Field label={<><Num n={10} />Auditory Brain Response</>} error={E("abrResult")}>
                <RadioGroup name="abr" value={r.abrResult} onChange={(v) => set({ abrResult: v })} options={NA_OPTIONS} disabled={dis || !r.abrInterpretation} />
              </Field>
              <Field label={<><Num n={11} />oVEMP<span className="font-normal text-subtle">{note("ovemp")}</span></>}>
                <RadioGroup name="ovemp" value={r.ovempResult} onChange={(v) => set({ ovempResult: v })} options={NA_OPTIONS} disabled={dis} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={<><Num n={12} />Right Amplitude</>}>
                  <Input disabled={dis} value={r.rightAmplitude} onChange={(e) => set({ rightAmplitude: e.target.value })} placeholder="e.g. 18.2 µV" />
                </Field>
                <Field label={<><Num n={13} />Left Amplitude</>}>
                  <Input disabled={dis} value={r.leftAmplitude} onChange={(e) => set({ leftAmplitude: e.target.value })} placeholder="e.g. 9.6 µV" />
                </Field>
              </div>
              <Field label={<><Num n={14} />Electrocochleography Impression<span className="font-normal text-subtle">{note("ecochg")}</span></>}>
                {textarea("ecochgImpression", "SP/AP ratio and impression")}
              </Field>
              <Field label={<><Num n={15} />Recommendation</>} error={E("recommendation")}>
                {textarea("recommendation", "Next steps for the referring provider", E("recommendation"))}
              </Field>
            </div>
          </Section>
          <div className="space-y-4">
            <section className="rounded-md border border-hairline bg-surface">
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
                    <MedicalHistoryAnswers resp={order.results?.medicalHistory} />
                    <SignatureRow signatures={order.historySignatures ?? order.results?.testingInfoSignatures} />
                  </>
                )}
                {rightTab === "order" && (
                  <>
                    <ul className="space-y-3 text-[12.5px]">
                      {order.tests.map((x) => {
                        const tt = L.test(x.testId)!;
                        return (
                          <li key={x.id}>
                            <p className="font-medium">{tt.testingPrompt}</p>
                            <p className={x.status === "performed" ? "" : "text-accent"}>{x.status === "performed" ? "Yes" : x.status === "pending" ? "Not recorded" : "No"}</p>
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
                    <SignatureRow signatures={order.testingSignatures ?? order.results?.testingInfoSignatures} />
                  </>
                )}
                {rightTab === "document" && (
                  <ul className="space-y-3 text-[12.5px]">
                    {order.tests.map((x, i) => (
                      <li key={x.id}>
                        <p className="font-medium">
                          {i + 1}. {L.test(x.testId)?.name}
                        </p>
                        {x.resultFiles.length ? (
                          x.resultFiles.map((f) => (
                            <button key={f.id} type="button" className="flex items-center gap-1.5 text-primary hover:underline" onClick={() => toast.info(f.fileName, { description: "Opened in a new tab (demo)." })}>
                              <FileText className="size-3.5" /> {f.fileName}
                            </button>
                          ))
                        ) : (
                          <p className="text-subtle">{x.status === "performed" ? "No files" : "Declined"}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
            <Section title="Activity Log">
              <ActivityFeed events={data.audit.filter((e) => e.entityId === order.id)} limit={8} />
            </Section>
          </div>
        </div>
      </PageBody>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent
          title="Preview"
          footer={
            <>
              <Button variant="outline" onClick={() => setPreview(false)}>
                Cancel
              </Button>
              <Button disabled={!confirmed} onClick={confirm}>
                Confirm Submit
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-md border border-hairline px-3 py-2.5 text-[12.5px]">
              <FileText className="size-4 text-primary" />
              <span className="flex-1">Medical History Information</span>
              <Button size="sm" variant="outline-primary" onClick={() => setDoc(true)}>
                <Eye className="!size-3.5" /> Preview
              </Button>
            </div>
            <CheckRow checked={confirmed} onChange={setConfirmed} label="I have read and confirmed the information in this report" />
            <p className="text-[11.5px] text-subtle">Confirming records your electronic signature, locks this version and sends the final report to {L.practice(order.practiceId)?.name} by email and fax.</p>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={doc} onOpenChange={setDoc}>
        <DialogContent title="Final report" className="max-w-3xl" footer={<Button onClick={() => setDoc(false)}>Close</Button>}>
          <FinalReportDoc order={finalized ? order : { ...order, report: r }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
