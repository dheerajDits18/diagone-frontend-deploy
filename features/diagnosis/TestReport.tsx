"use client";

import * as React from "react";
import { FileText, Undo2 } from "lucide-react";
import { toast } from "sonner";
import type { ApiOrder } from "@/lib/api-types";
import type { DiagnosisReport, SignerCheck, TestFinding } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Banner, Section } from "@/components/shared/Section";
import { Field, RadioGroup } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { openCorrection } from "@/lib/corrections";
import { fmtStamp, fmtUS } from "@/lib/dates";
import {
  emptyFinding,
  isFindingMissing,
  missingFindingsMessage,
} from "@/lib/findings";
import { isSignedWithoutLines, openingLineErrors } from "@/lib/opening-lines";
import { patientName } from "@/lib/order-status";
import { documentUrl, orderApi, type TestReportInput } from "@/lib/orders-api";
import { emptyReport } from "@/lib/report";
import { testSectionId } from "@/lib/summary-draft";
import { MissingFindings, NA_OPTIONS } from "./FindingFields";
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
import { SendBackDialog } from "./SendBackDialog";
import { SignDialog } from "./SignDialog";
import { DraftButton, DraftPanel, useSummaryDraft } from "./SummaryDraft";
import { ReportDueLine } from "./ReportDueLine";
import { TestFindingSection } from "./TestFindingSection";

type Form = Pick<
  DiagnosisReport,
  | "medicalHistory"
  | "cstOption"
  | "cstImpression"
  | "cstResult"
  | "recommendation"
> & { answer: string; findingsSummary: string };

/**
 * The doctor's report, with a section for each ordered test (TB5). Before signing, the doctor can send
 * tests back to the technician. The form starts again after that: see `LiveDiagnosis`.
 */
export function TestReport({
  order,
  onChanged,
  onReload,
}: {
  order: ApiOrder;
  onChanged: (order: ApiOrder) => void;
  onReload: () => void;
}) {
  const { def } = useAuth();
  const L = useCatalog();
  const p = L.patientOf(order);
  const correction = openCorrection(order);
  const finalized = !!order.report?.finalizedAt;
  const oldLayout = isSignedWithoutLines(order.report);
  const hasCst = !!order.reportForm?.cstSection;
  const performed = order.tests.filter((t) => t.status === "performed");
  const pdf = order.documents.find((d) => d.kind === "final_report");

  const [form, setForm] = React.useState<Form>(() => {
    const r = { ...emptyReport(), ...order.report };
    return {
      medicalHistory: r.medicalHistory,
      cstOption: r.cstOption,
      cstImpression: r.cstImpression,
      cstResult: r.cstResult,
      answer: r.answer ?? "",
      recommendation: r.recommendation,
      findingsSummary: r.findingsSummary ?? "",
    };
  });
  const [findings, setFindings] = React.useState<TestFinding[]>(() =>
    performed.map(
      (t) =>
        order.report?.findings?.find((f) => f.orderTestId === t.id) ??
        emptyFinding(t.id),
    ),
  );
  const [tried, setTried] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [dialog, setDialog] = React.useState<"sign" | "send-back" | null>(null);
  /** Why the API refused this signer: kept on screen until a save goes through. */
  const [refused, setRefused] = React.useState<SignerCheck | null>(null);
  const lab = useLabSigner(order, refused);
  const disabled =
    finalized || !!correction || busy || lab.doctorBeside || lab.mayNotWrite;
  const set = (change: Partial<Form>) => setForm((f) => ({ ...f, ...change }));

  const choose = "Select Normal or Abnormal";
  const errors: Partial<Record<keyof Form, string>> = {
    ...(form.medicalHistory.trim()
      ? {}
      : { medicalHistory: "Medical History can't be blank" }),
    ...(hasCst && !form.cstResult ? { cstResult: choose } : {}),
    ...openingLineErrors(form),
  };
  const E = (k: keyof Form) => (tried ? (errors[k] ?? null) : null);
  const missing = performed.filter((t) =>
    isFindingMissing(
      t,
      findings.find((f) => f.orderTestId === t.id),
    ),
  );

  const input = (): TestReportInput => {
    const { cstOption, cstImpression, cstResult, ...rest } = form;
    return {
      ...rest,
      ...(hasCst ? { cstOption, cstImpression, cstResult } : {}),
      findings,
      correctionsSeen: order.corrections?.length ?? 0,
    };
  };

  /** True when it worked. */
  const run = async (
    work: () => Promise<ApiOrder>,
    done?: () => void,
  ): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    try {
      onChanged(await work());
      setRefused(null);
      setDialog(null);
      done?.();
      return true;
    } catch (e) {
      // The API client has already toasted the failure; a signer refusal also stays on screen.
      const refusal = signerRefusal(e);
      if (refusal) {
        setRefused(refusal);
        setDialog(null);
      }
      return false;
    } finally {
      setBusy(false);
    }
  };
  const draft = useSummaryDraft({
    order,
    findings,
    missing,
    // The API drafts from what is saved.
    save: () => run(() => orderApi.saveReport(order.id, input())),
  });
  const save = () =>
    void run(
      () => orderApi.saveReport(order.id, input()),
      () =>
        toast.success("Diagnosis saved", {
          description: "Draft saved. Submit when ready to sign.",
        }),
    );
  const submit = () => {
    setTried(true);
    if (missing.length) return toast.error(missingFindingsMessage(missing));
    if (Object.keys(errors).length)
      return toast.error("Please complete the highlighted fields");
    setDialog("sign");
  };
  const sign = () =>
    void run(
      // The name on the signature comes from the signed-in account on the server.
      () =>
        orderApi.finalizeReport(order.id, input(), {
          signerName: def.persona.name,
          signerRole: "doctor",
          image: null,
        }),
      () =>
        toast.success("Report signed", {
          description:
            "Saved as a PDF on the portal. It has not been sent by email or fax.",
        }),
    );
  const sendBack = (orderTestIds: string[], reason: string) =>
    void run(
      async () => {
        // Keeps what the doctor has written so far.
        await orderApi.saveReport(order.id, input());
        return orderApi.sendBack(order.id, orderTestIds, reason);
      },
      () => toast.success("Sent back to the technician"),
    );

  const text = (k: "medicalHistory" | "cstImpression" | "findingsSummary") => ({
    id: `report-${k}`,
    rows: 3,
    disabled,
    value: form[k],
    invalid: !!E(k),
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) =>
      set({ [k]: e.target.value }),
  });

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
            <Button
              variant="outline"
              disabled={!pdf}
              onClick={() =>
                pdf &&
                window.open(documentUrl(order.id, pdf.id), "_blank", "noopener")
              }
            >
              <FileText className="!size-3.5" /> View final report
            </Button>
          ) : correction || lab.doctorBeside || lab.mayNotWrite ? undefined : (
            <>
              {performed.length > 0 && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setDialog("send-back")}
                >
                  <Undo2 className="!size-3.5" /> Send back
                </Button>
              )}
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
        {!finalized && !correction && <SignerBanners lab={lab} />}
        {tried && !disabled && <MissingFindings tests={missing} />}
        {correction && (
          <Banner
            title={`Sent back to the technician on ${fmtStamp(correction.sentBackAt)}`}
            actions={
              <Button size="sm" variant="outline" onClick={onReload}>
                Check again
              </Button>
            }
          >
            <p className="whitespace-pre-line">{correction.reason}</p>
            <p className="mt-1">
              The report can be finished once the technician has corrected and
              signed the results.
            </p>
          </Banner>
        )}
        {!finalized && !correction && order.results?.dueDate && (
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
            value={{ answer: form.answer, recommendation: form.recommendation }}
            onChange={set}
            errors={{
              answer: E("answer"),
              recommendation: E("recommendation"),
            }}
            disabled={disabled}
            signed={finalized}
          />
        )}
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <div className="min-w-0 space-y-4">
            {lab.doctorBeside && !finalized ? (
              <NotSignedYet />
            ) : (
              <>
                {order.tests.map((t) => (
                  <TestFindingSection
                    key={t.id}
                    id={testSectionId(t.id)}
                    order={order}
                    test={t}
                    finding={
                      findings.find((f) => f.orderTestId === t.id) ??
                      emptyFinding(t.id)
                    }
                    onChange={(next) =>
                      setFindings((all) =>
                        all.map((f) =>
                          f.orderTestId === next.orderTestId ? next : f,
                        ),
                      )
                    }
                    disabled={disabled}
                    missing={tried && missing.includes(t)}
                  />
                ))}
                <Section title="Summary">
                  <div className="space-y-5">
                    {(!finalized || form.findingsSummary) && (
                      <div className="space-y-3">
                        <Field
                          label="Summary of findings"
                          htmlFor="report-findingsSummary"
                          optional={!finalized}
                          hint={
                            finalized
                              ? undefined
                              : "Printed in the report only if you fill it in."
                          }
                        >
                          <Textarea
                            {...text("findingsSummary")}
                            maxLength={4000}
                          />
                        </Field>
                        {!disabled && <DraftButton draft={draft} />}
                        {!finalized && !correction && (
                          <DraftPanel
                            draft={draft}
                            tests={order.tests}
                            value={form}
                            disabled={disabled}
                            onUse={(change) => {
                              set(change);
                              draft.recordUse();
                            }}
                          />
                        )}
                      </div>
                    )}
                    <Field
                      label="Medical History"
                      htmlFor="report-medicalHistory"
                      error={E("medicalHistory")}
                    >
                      <Textarea
                        {...text("medicalHistory")}
                        placeholder="Summarise the relevant history and symptoms"
                      />
                    </Field>
                    {hasCst && (
                      <>
                        <Field label="Cervical Screening Test (CST) Impression">
                          <div className="space-y-2">
                            <Select
                              value={form.cstOption}
                              onValueChange={(cstOption) => set({ cstOption })}
                              disabled={disabled}
                            >
                              <SelectTrigger aria-label="CST impression">
                                <SelectValue placeholder="Select impression" />
                              </SelectTrigger>
                              <SelectContent>
                                {(L.reference?.cstOptions ?? []).map((o) => (
                                  <SelectItem key={o} value={o}>
                                    {o}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Textarea
                              {...text("cstImpression")}
                              aria-label="Additional CST notes"
                              placeholder="Additional CST notes"
                            />
                          </div>
                        </Field>
                        <Field
                          label="Cervical Screening Test (CST)"
                          error={E("cstResult")}
                        >
                          <RadioGroup
                            name="cst"
                            value={form.cstResult}
                            onChange={(cstResult) => set({ cstResult })}
                            options={NA_OPTIONS}
                            disabled={disabled}
                          />
                        </Field>
                      </>
                    )}
                    {oldLayout && (
                      <Field
                        label="Recommendation"
                        htmlFor="report-recommendation"
                      >
                        <Textarea
                          id="report-recommendation"
                          rows={3}
                          disabled
                          value={form.recommendation}
                        />
                      </Field>
                    )}
                  </div>
                </Section>
              </>
            )}
          </div>
          <div className="min-w-0 space-y-4">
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
      {dialog === "sign" && (
        <SignDialog
          patient={patientName(p)}
          orderNumber={order.orderNumber}
          lines={form}
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={sign}
        />
      )}
      {dialog === "send-back" && (
        <SendBackDialog
          tests={performed}
          busy={busy}
          onClose={() => setDialog(null)}
          onSend={sendBack}
        />
      )}
    </div>
  );
}
