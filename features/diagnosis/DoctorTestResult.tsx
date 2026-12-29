"use client";

import * as React from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import type { DiagnosisReport, SignerCheck, TestFinding } from "@/types/domain";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { documentUrl, orderApi, type ReportInput } from "@/lib/orders-api";
import {
  emptyFinding,
  FIXED_FIELD,
  fixedField,
  isFindingMissing,
  missingFindingsMessage,
} from "@/lib/findings";
import { isSignedWithoutLines, openingLineErrors } from "@/lib/opening-lines";
import { patientName } from "@/lib/order-status";
import { fmtStamp, fmtUS } from "@/lib/dates";
import { emptyReport } from "@/lib/report";
import { FindingFields, MissingFindings, NA_OPTIONS } from "./FindingFields";
import {
  ClinicianDiagnoses,
  NotSignedYet,
  SignerBanners,
  SignerLicenceNote,
  signerRefusal,
  useLabSigner,
} from "./LabSigner";
import { OpeningLines } from "./OpeningLines";
import { PatientRecord } from "./PatientRecord";
import { ReportDueLine } from "./ReportDueLine";
import { SignDialog } from "./SignDialog";

function Num({ n }: { n: number }) {
  return (
    <span className="mr-1.5 inline-grid size-5 place-items-center rounded-full bg-primary-soft text-[10.5px] font-semibold text-primary">
      {n}
    </span>
  );
}

/** The fields the API saves. The version, signature and deliveries are the API's own. */
function formOf(r: DiagnosisReport): Omit<ReportInput, "findings"> {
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
    answer,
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
    answer,
    recommendation,
  };
}

/** The fixed form, for orders placed before the per-test form. */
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
  const oldLayout = isSignedWithoutLines(order.report);
  const lines = (r: DiagnosisReport) => ({
    answer: r.answer ?? "",
    recommendation: r.recommendation,
  });
  const pdf = order.documents.find((d) => d.kind === "final_report");
  const [r, setR] = React.useState<DiagnosisReport>(() => ({
    ...emptyReport(),
    ...order.report,
  }));
  /** The performed tests this form has no field for: each gets a result and impression of its own. */
  const ownEntry = order.tests.filter(
    (x) =>
      x.status === "performed" &&
      !fixedField(x) &&
      // A report signed before these entries existed stays as it was.
      (!finalized || r.findings?.some((f) => f.orderTestId === x.id)),
  );
  const [findings, setFindings] = React.useState<TestFinding[]>(() =>
    ownEntry.map(
      (x) =>
        order.report?.findings?.find((f) => f.orderTestId === x.id) ??
        emptyFinding(x.id),
    ),
  );
  const findingOf = (id: string) =>
    findings.find((f) => f.orderTestId === id) ?? emptyFinding(id);
  const [tried, setTried] = React.useState(false);
  const [preview, setPreview] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  /** Why the API refused this signer: kept on screen until a save goes through. */
  const [refused, setRefused] = React.useState<SignerCheck | null>(null);
  const lab = useLabSigner(order, refused);

  const t = (id: string) => order.tests.find((x) => x.test.code === id);
  const note = (id: string) => {
    const x = t(id);
    if (!x) return " (not ordered)";
    if (x.status === "declined" || x.status === "skipped")
      return ` (Not performed: ${x.declination ? x.declination.explanation || x.declination.reason : "no reason recorded"})`;
    return "";
  };

  const missing = order.tests.filter((x) => {
    if (x.status !== "performed") return false;
    const field = fixedField(x);
    return field
      ? !r[field].trim()
      : isFindingMissing(x, findingOf(x.id), true);
  });
  /** Set when this test was performed and its field on the form is still empty. */
  const lacks = (code: keyof typeof FIXED_FIELD, message: string) =>
    missing.some((x) => x.test.code === code) ? message : null;
  const turnOn = "Enable interpretation, then select Normal or Abnormal";

  const lineErrors = openingLineErrors(lines(r));
  const errors = {
    answer: lineErrors.answer ?? null,
    recommendation: lineErrors.recommendation ?? null,
    medicalHistory: !r.medicalHistory.trim()
      ? "Medical History can't be blank"
      : null,
    cstResult: !r.cstResult ? "Select Normal or Abnormal" : null,
    ctsibResult:
      r.ctsibInterpretation && !r.ctsibResult
        ? "Select Normal or Abnormal"
        : lacks("CTSIB", turnOn),
    tympResult:
      r.tympInterpretation && !r.tympResult
        ? "Select Normal or Abnormal"
        : lacks("Tymp", turnOn),
    abrResult:
      r.abrInterpretation && !r.abrResult
        ? "Select Normal or Abnormal"
        : lacks("ABR", turnOn),
    ovempResult: lacks("oVEMP", "Select Normal or Abnormal"),
    ecochgImpression: lacks("ECochG", "Write the impression"),
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  const set = (patch: Partial<DiagnosisReport>) =>
    setR((x) => ({ ...x, ...patch }));
  const dis = finalized || busy || lab.doctorBeside || lab.mayNotWrite;

  const run = async (work: () => Promise<ApiOrder>, done: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      onChanged(await work());
      setRefused(null);
      done();
    } catch (e) {
      // The API client has already toasted the failure; a signer refusal also stays on screen.
      const refusal = signerRefusal(e);
      if (refusal) {
        setRefused(refusal);
        setPreview(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    void run(
      () => orderApi.saveReport(order.id, { ...formOf(r), findings }),
      () =>
        toast.success("Diagnosis saved", {
          description: "Draft saved. Submit when ready to sign.",
        }),
    );
  const submit = () => {
    setTried(true);
    if (missing.length) return toast.error(missingFindingsMessage(missing));
    if (Object.values(errors).some(Boolean))
      return toast.error("Please complete the highlighted fields");
    setPreview(true);
  };
  const confirm = () =>
    void run(
      // The name on the signature comes from the signed-in account on the server.
      () =>
        orderApi.finalizeReport(
          order.id,
          { ...formOf(r), findings },
          {
            signerName: def.persona.name,
            signerRole: "doctor",
            image: null,
          },
        ),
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
          ) : lab.doctorBeside || lab.mayNotWrite ? undefined : (
            <>
              <Button variant="outline" disabled={busy} onClick={save}>
                Save
              </Button>
              <Button
                disabled={busy || lab.licenceBad}
                title={lab.licenceBad ? lab.check?.message : undefined}
                onClick={submit}
              >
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
            <SignerLicenceNote order={order} />
            The final report is saved as a PDF and can be downloaded from the
            order. It has not been sent by email or fax.
          </Banner>
        )}
        {!finalized && <SignerBanners lab={lab} />}
        {tried && !dis && <MissingFindings tests={missing} />}
        {!finalized && order.results?.dueDate && (
          <ReportDueLine results={order.results} />
        )}
        <section className="rounded-card border border-line-soft bg-surface shadow-card px-5 py-3 text-[12.5px]">
          <span className="font-medium">{p ? patientName(p) : "Patient"}</span>
          <span className="text-subtle">
            {" "}
            · {p ? fmtUS(p.dob) : ""} · {L.practice(order.practiceId)?.name} ·
            Order {order.orderNumber}
          </span>
        </section>
        {!(lab.doctorBeside && !finalized) && !oldLayout && (
          <OpeningLines
            value={lines(r)}
            onChange={set}
            errors={{
              answer: E("answer"),
              recommendation: E("recommendation"),
            }}
            disabled={dis}
            signed={finalized}
          />
        )}
        <div className="grid gap-4 xl:grid-cols-2">
          {lab.doctorBeside && !finalized ? (
            <NotSignedYet />
          ) : (
            <Section
              title={
                lab.labSigns ? "Lab specialist's report" : "Doctor's diagnosis"
              }
            >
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
                        {note("CTSIB")}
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
                        {note("Tymp")}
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
                        {note("OAE")}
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
                        {note("ABR")}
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
                        {note("oVEMP")}
                      </span>
                    </>
                  }
                  error={E("ovempResult")}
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
                        {note("ECochG")}
                      </span>
                    </>
                  }
                  error={E("ecochgImpression")}
                >
                  {textarea(
                    "ecochgImpression",
                    "SP/AP ratio and impression",
                    E("ecochgImpression"),
                  )}
                </Field>
                {ownEntry.map((x) => (
                  <FindingFields
                    key={x.id}
                    test={x}
                    label={x.test.name}
                    finding={findingOf(x.id)}
                    onChange={(next) =>
                      setFindings((all) =>
                        all.map((f) =>
                          f.orderTestId === next.orderTestId ? next : f,
                        ),
                      )
                    }
                    disabled={dis}
                    missing={tried && missing.includes(x)}
                    isFixedForm
                  />
                ))}
                {oldLayout && (
                  <Field
                    label={
                      <>
                        <Num n={15} />
                        Recommendation
                      </>
                    }
                  >
                    {textarea("recommendation", "")}
                  </Field>
                )}
              </div>
            </Section>
          )}
          <div className="space-y-4">
            {lab.labSigns && finalized && (
              <ClinicianDiagnoses
                order={order}
                canAdd={lab.canAddDiagnosis}
                onChanged={onChanged}
              />
            )}
            <PatientRecord order={order} />
          </div>
        </div>
      </PageBody>

      {preview && (
        <SignDialog
          patient={patientName(p)}
          orderNumber={order.orderNumber}
          lines={lines(r)}
          busy={busy}
          onClose={() => setPreview(false)}
          onConfirm={confirm}
        />
      )}
    </div>
  );
}
