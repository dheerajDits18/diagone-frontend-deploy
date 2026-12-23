"use client";

import * as React from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import type {
  DiagnosisReport,
  NormalAbnormal,
  Signature,
} from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Banner, Section } from "@/components/shared/Section";
import { CheckRow, Field, RadioGroup } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { LineTabs } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  documentUrl,
  orderApi,
  resultFileUrl,
  type ReportInput,
} from "@/lib/orders-api";
import { patientName } from "@/lib/order-status";
import { fmtStamp, fmtUS } from "@/lib/dates";
import { emptyReport } from "@/lib/report";

const NA_OPTIONS: { value: Exclude<NormalAbnormal, "">; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "abnormal", label: "Abnormal" },
];

function Num({ n }: { n: number }) {
  return (
    <span className="mr-1.5 inline-grid size-5 place-items-center rounded-full bg-primary-soft text-[10.5px] font-semibold text-primary">
      {n}
    </span>
  );
}

/** The fields the API saves. The version, signature and deliveries are the API's own. */
function formOf(r: DiagnosisReport): ReportInput {
  const {
    medicalHistory,
    cstOption,
    cstImpression,
    cstResult,
    ctsibInterpretation,
    ctsibResult,
    tympInterpretation,
    tympResult,
    oaeInterpretation,
    abrInterpretation,
    abrResult,
    ovempResult,
    rightAmplitude,
    leftAmplitude,
    ecochgImpression,
    recommendation,
  } = r;
  return {
    medicalHistory,
    cstOption,
    cstImpression,
    cstResult,
    ctsibInterpretation,
    ctsibResult,
    tympInterpretation,
    tympResult,
    oaeInterpretation,
    abrInterpretation,
    abrResult,
    ovempResult,
    rightAmplitude,
    leftAmplitude,
    ecochgImpression,
    recommendation,
  };
}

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

/** The patient's saved answers, with each question's text from the question set the technician used. */
function HistoryAnswers({ order }: { order: ApiOrder }) {
  const L = useCatalog();
  const resp = order.results?.medicalHistory ?? order.medicalHistoryDraft;
  if (!resp)
    return (
      <p className="text-[12.5px] text-subtle">
        No medical history was recorded.
      </p>
    );
  const set = L.reference?.questionSets?.find(
    (q) => q.id === resp.questionSetId && q.version === resp.questionSetVersion,
  );
  return (
    <ol className="space-y-2.5 text-[12.5px]">
      {resp.answers.map((a, i) => (
        <li key={a.questionId}>
          <p className="font-medium">
            {i + 1}.{" "}
            {set?.questions.find((q) => q.id === a.questionId)?.prompt ??
              a.questionId}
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

export function DoctorTestResult({
  order,
  onChanged,
}: {
  order: ApiOrder;
  onChanged: (order: ApiOrder) => void;
}) {
  const { def } = useAuth();
  const L = useCatalog();
  const cstOptions = L.reference?.cstOptions ?? [];
  const p = L.patientOf(order);
  const finalized = !!order.report?.finalizedAt;
  const pdf = order.documents.find((d) => d.kind === "final_report");
  const [r, setR] = React.useState<DiagnosisReport>(() => ({
    ...emptyReport(),
    ...order.report,
  }));
  const [tried, setTried] = React.useState(false);
  const [preview, setPreview] = React.useState(false);
  const [confirmed, setConfirmed] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [rightTab, setRightTab] = React.useState<
    "history" | "order" | "document"
  >("history");

  const t = (id: string) =>
    order.tests.find((x) => L.test(x.testId)?.code === id);
  const note = (id: string) => {
    const x = t(id);
    if (!x) return " (not ordered)";
    if (x.status === "declined" || x.status === "skipped")
      return ` (Patient declined${x.declination ? `: ${x.declination.explanation || x.declination.reason}` : ""})`;
    return "";
  };

  const errors = {
    medicalHistory: !r.medicalHistory.trim()
      ? "Medical History can't be blank"
      : null,
    cstResult: !r.cstResult ? "Select Normal or Abnormal" : null,
    ctsibResult:
      r.ctsibInterpretation && !r.ctsibResult
        ? "Select Normal or Abnormal"
        : null,
    tympResult:
      r.tympInterpretation && !r.tympResult
        ? "Select Normal or Abnormal"
        : null,
    abrResult:
      r.abrInterpretation && !r.abrResult ? "Select Normal or Abnormal" : null,
    recommendation: !r.recommendation.trim()
      ? "Recommendation can't be blank"
      : null,
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  const set = (patch: Partial<DiagnosisReport>) =>
    setR((x) => ({ ...x, ...patch }));
  const dis = finalized || busy;

  const run = async (work: () => Promise<ApiOrder>, done: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      onChanged(await work());
      done();
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    void run(
      () => orderApi.saveReport(order.id, formOf(r)),
      () =>
        toast.success("Diagnosis saved", {
          description: "Draft saved. Submit when ready to sign.",
        }),
    );
  const submit = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean))
      return toast.error("Please complete the highlighted fields");
    setConfirmed(false);
    setPreview(true);
  };
  const confirm = () =>
    void run(
      // The name on the signature comes from the signed-in account on the server.
      () =>
        orderApi.finalizeReport(order.id, formOf(r), {
          signerName: def.persona.name,
          signerRole: "doctor",
          image: null,
        }),
      () => {
        setPreview(false);
        toast.success("Report signed", {
          description:
            "Saved as a PDF on the portal. It has not been sent by email or fax.",
        });
      },
    );
  const openPdf = () =>
    pdf && window.open(documentUrl(order.id, pdf.id), "_blank", "noopener");

  const textarea = (
    k: keyof DiagnosisReport,
    placeholder: string,
    err?: string | null,
  ) => (
    <Textarea
      rows={3}
      disabled={dis}
      value={String(r[k] ?? "")}
      onChange={(e) => set({ [k]: e.target.value } as Partial<DiagnosisReport>)}
      placeholder={placeholder}
      invalid={!!err}
    />
  );

  return (
    <div>
      <PageHeader
        title="Test Result"
        crumbs={[
          { label: "Orders", to: "orders" },
          { label: patientName(p), to: `order-${order.id}` },
          { label: "Test Result" },
        ]}
        meta={
          finalized ? <Pill tone="emerald">Result finalized</Pill> : undefined
        }
        actions={
          finalized ? (
            <Button variant="outline" disabled={!pdf} onClick={openPdf}>
              <FileText className="!size-3.5" /> View final report
            </Button>
          ) : (
            <>
              <Button variant="outline" disabled={busy} onClick={save}>
                Save
              </Button>
              <Button disabled={busy} onClick={submit}>
                Submit
              </Button>
            </>
          )
        }
      />
      <PageBody>
        {finalized && (
          <Banner
            tone="success"
            title={`Signed by ${order.report!.finalizedBy} on ${fmtStamp(order.report!.finalizedAt!)}`}
          >
            The final report is saved as a PDF and can be downloaded from the
            order. It has not been sent by email or fax.
          </Banner>
        )}
        {!finalized && order.results?.dueDate && (
          <p className="text-[12px] text-subtle">
            Results submitted {fmtStamp(order.results.submittedAt)} by{" "}
            {order.results.submittedBy}. Report due{" "}
            {fmtUS(order.results.dueDate)}.
          </p>
        )}
        <section className="rounded-md border border-hairline bg-surface px-5 py-3 text-[12.5px]">
          <span className="font-medium">{p ? patientName(p) : "Patient"}</span>
          <span className="text-subtle">
            {" "}
            · {p ? fmtUS(p.dob) : ""} · {L.practice(order.practiceId)?.name} ·
            Order {order.orderNumber}
          </span>
        </section>
        <div className="grid gap-4 xl:grid-cols-2">
          <Section title="Doctor's diagnosis">
            <div className="space-y-5">
              <Field
                label={
                  <>
                    <Num n={1} />
                    Medical History
                  </>
                }
                error={E("medicalHistory")}
              >
                {textarea(
                  "medicalHistory",
                  "Summarise the relevant history and symptoms",
                  E("medicalHistory"),
                )}
              </Field>
              <Field
                label={
                  <>
                    <Num n={2} />
                    Cervical Screening Test (CST) Impression
                  </>
                }
              >
                <div className="space-y-2">
                  <Select
                    value={r.cstOption}
                    onValueChange={(v) => set({ cstOption: v })}
                    disabled={dis}
                  >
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
              <Field
                label={
                  <>
                    <Num n={3} />
                    Cervical Screening Test (CST)
                  </>
                }
                error={E("cstResult")}
              >
                <RadioGroup
                  name="cst"
                  value={r.cstResult}
                  onChange={(v) => set({ cstResult: v })}
                  options={NA_OPTIONS}
                  disabled={dis}
                />
              </Field>
              <Field
                label={
                  <>
                    <Num n={4} />
                    Clinical Test of Sensory Interaction on Balance Impression
                    <span className="font-normal text-subtle">
                      {note("ctsib")}
                    </span>
                  </>
                }
              >
                <CheckRow
                  label="Enable Interpretation"
                  checked={r.ctsibInterpretation}
                  onChange={(v) =>
                    set({
                      ctsibInterpretation: v,
                      ctsibResult: v ? r.ctsibResult : "",
                    })
                  }
                  disabled={dis}
                />
              </Field>
              <Field
                label={
                  <>
                    <Num n={5} />
                    Clinical Test of Sensory Interaction on Balance
                  </>
                }
                error={E("ctsibResult")}
              >
                <RadioGroup
                  name="ctsib"
                  value={r.ctsibResult}
                  onChange={(v) => set({ ctsibResult: v })}
                  options={NA_OPTIONS}
                  disabled={dis || !r.ctsibInterpretation}
                />
              </Field>
              <Field
                label={
                  <>
                    <Num n={6} />
                    Tympanometry Impression
                    <span className="font-normal text-subtle">
                      {note("tymp")}
                    </span>
                  </>
                }
              >
                <CheckRow
                  label="Enable Interpretation"
                  checked={r.tympInterpretation}
                  onChange={(v) =>
                    set({
                      tympInterpretation: v,
                      tympResult: v ? r.tympResult : "",
                    })
                  }
                  disabled={dis}
                />
              </Field>
              <Field
                label={
                  <>
                    <Num n={7} />
                    Tympanometry
                  </>
                }
                error={E("tympResult")}
              >
                <RadioGroup
                  name="tymp"
                  value={r.tympResult}
                  onChange={(v) => set({ tympResult: v })}
                  options={NA_OPTIONS}
                  disabled={dis || !r.tympInterpretation}
                />
              </Field>
              <Field
                label={
                  <>
                    <Num n={8} />
                    Otoacoustic Emission Impression
                    <span className="font-normal text-subtle">
                      {note("oae")}
                    </span>
                  </>
                }
              >
                <CheckRow
                  label="Enable Interpretation"
                  checked={r.oaeInterpretation}
                  onChange={(v) => set({ oaeInterpretation: v })}
                  disabled={dis}
                />
              </Field>
              <Field
                label={
                  <>
                    <Num n={9} />
                    Auditory Brain Response Impression
                    <span className="font-normal text-subtle">
                      {note("abr")}
                    </span>
                  </>
                }
              >
                <CheckRow
                  label="Enable Interpretation"
                  checked={r.abrInterpretation}
                  onChange={(v) =>
                    set({
                      abrInterpretation: v,
                      abrResult: v ? r.abrResult : "",
                    })
                  }
                  disabled={dis}
                />
              </Field>
              <Field
                label={
                  <>
                    <Num n={10} />
                    Auditory Brain Response
                  </>
                }
                error={E("abrResult")}
              >
                <RadioGroup
                  name="abr"
                  value={r.abrResult}
                  onChange={(v) => set({ abrResult: v })}
                  options={NA_OPTIONS}
                  disabled={dis || !r.abrInterpretation}
                />
              </Field>
              <Field
                label={
                  <>
                    <Num n={11} />
                    oVEMP
                    <span className="font-normal text-subtle">
                      {note("ovemp")}
                    </span>
                  </>
                }
              >
                <RadioGroup
                  name="ovemp"
                  value={r.ovempResult}
                  onChange={(v) => set({ ovempResult: v })}
                  options={NA_OPTIONS}
                  disabled={dis}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={
                    <>
                      <Num n={12} />
                      Right Amplitude
                    </>
                  }
                >
                  <Input
                    disabled={dis}
                    value={r.rightAmplitude}
                    onChange={(e) => set({ rightAmplitude: e.target.value })}
                    placeholder="e.g. 18.2 µV"
                  />
                </Field>
                <Field
                  label={
                    <>
                      <Num n={13} />
                      Left Amplitude
                    </>
                  }
                >
                  <Input
                    disabled={dis}
                    value={r.leftAmplitude}
                    onChange={(e) => set({ leftAmplitude: e.target.value })}
                    placeholder="e.g. 9.6 µV"
                  />
                </Field>
              </div>
              <Field
                label={
                  <>
                    <Num n={14} />
                    Electrocochleography Impression
                    <span className="font-normal text-subtle">
                      {note("ecochg")}
                    </span>
                  </>
                }
              >
                {textarea("ecochgImpression", "SP/AP ratio and impression")}
              </Field>
              <Field
                label={
                  <>
                    <Num n={15} />
                    Recommendation
                  </>
                }
                error={E("recommendation")}
              >
                {textarea(
                  "recommendation",
                  "Next steps for the referring provider",
                  E("recommendation"),
                )}
              </Field>
            </div>
          </Section>
          <div className="space-y-4">
            <section className="rounded-md border border-hairline bg-surface">
              <div className="flex flex-wrap items-center gap-3 border-b border-hairline px-5 pt-2">
                <h2 className="text-[15px] font-semibold">
                  Patient Test Result
                </h2>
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
                        const tt = L.test(x.testId);
                        return (
                          <li key={x.id}>
                            <p className="font-medium">
                              {tt?.testingPrompt ?? tt?.name}
                            </p>
                            <p
                              className={
                                x.status === "performed" ? "" : "text-accent"
                              }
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
                                {x.declination.reason}.{" "}
                                {x.declination.explanation}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    <SignatureRow
                      signatures={
                        order.testingSignatures ??
                        order.results?.testingInfoSignatures
                      }
                    />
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
          </div>
        </div>
      </PageBody>

      <Dialog open={preview} onOpenChange={(v) => !busy && setPreview(v)}>
        <DialogContent
          title="Sign and finalize"
          footer={
            <>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setPreview(false)}
              >
                Cancel
              </Button>
              <Button disabled={!confirmed || busy} onClick={confirm}>
                {busy ? "Signing…" : "Confirm Submit"}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <CheckRow
              checked={confirmed}
              onChange={setConfirmed}
              label="I have read and confirmed the information in this report"
            />
            <p className="text-[11.5px] text-subtle">
              Confirming records your electronic signature, locks this version
              and saves the final report as a PDF on the portal. It is not sent
              by email or fax.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
