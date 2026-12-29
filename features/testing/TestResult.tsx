"use client";

import * as React from "react";
import { Ban, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import type { OrderTest, Signature } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { navigateTo } from "@/context/Router";
import { Letterhead } from "@/components/layout/Logo";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Banner } from "@/components/shared/Section";
import { Field, YesNo } from "@/components/shared/Form";
import { SignaturePad } from "@/components/shared/SignaturePad";
import { FileDrop, FileList } from "@/components/shared/FileDrop";
import { Button } from "@/components/ui/button";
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
import { ApiError } from "@/lib/api";
import { isTestOpen, openCorrection } from "@/lib/corrections";
import {
  orderApi,
  resultFileUrl,
  type OutcomeInput,
  type SignatureInput,
} from "@/lib/orders-api";
import { patientName } from "@/lib/order-status";
import { fmtStamp, fmtUS } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  QuestionFields,
  answersFrom,
  answersToSend,
  missingQuestions,
  type Answers,
} from "./QuestionFields";
import {
  ValueFields,
  missingValues,
  valuesFrom,
  valuesToSend,
  type Values,
} from "./ValueFields";

type Tab = "history" | "order" | "document";
/** Result files go through the web server, which allows 4 MB. */
const MAX_FILE_MB = 4;

interface Props {
  order: ApiOrder;
  onChanged: (order: ApiOrder) => void;
}

/**
 * The technician's screen, on the API. The session is opened with a button (the API sets the status),
 * every save goes to the API, and the order shown is always the one the API returned. Signatures are
 * drawn by hand. Nothing here is kept in the browser's storage. After the doctor's "Send back", only
 * the chosen tests can change, and only the technician signs again.
 */
export function TestResult({ order, onChanged }: Props) {
  const { def } = useAuth();
  const L = useCatalog();
  const patient = L.patientOf(order);
  const pName = patient ? patientName(patient) : "Patient";
  const correction = openCorrection(order);
  const [tab, setTab] = React.useState<Tab>(correction ? "order" : "history");
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const inSession = order.status === "test_in_progress";
  const submitted = !!order.results?.submittedAt;
  // L1: who signs the report, by the location's setting.
  const signerName =
    order.reportSigner === "lab_specialist"
      ? "the lab's specialist"
      : "the doctor";
  const readOnly = !inSession;
  const performed = order.tests.filter((t) => t.status === "performed");
  const historyDone =
    !!order.medicalHistoryDraft && (order.historySignatures?.length ?? 0) >= 2;
  const orderDone =
    order.tests.every((t) => t.status !== "pending") &&
    (order.testingSignatures?.length ?? 0) >= (correction ? 1 : 2);
  const docsDone =
    orderDone && performed.every((t) => t.resultFiles.length > 0);

  const run = async (work: () => Promise<ApiOrder>, done: string) => {
    if (busy) return;
    setBusy(true);
    try {
      onChanged(await work());
      toast.success(done);
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  const trySubmit = () => {
    if (!historyDone) {
      setTab("history");
      return toast.error("Complete and save the medical history first", {
        description: "Every question and both signatures are required.",
      });
    }
    if (!orderDone) {
      setTab("order");
      return toast.error(
        correction
          ? "Save and sign the corrected testing information"
          : "Record every test and sign the testing information",
      );
    }
    if (!docsDone) {
      setTab("document");
      return toast.error("Upload results for every performed test");
    }
    setPreviewOpen(true);
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = await orderApi.submitResults(order.id);
      onChanged(next);
      setPreviewOpen(false);
      // The API's reply, shown by the client, says who signs the report.
      navigateTo(`order-${order.id}`);
    } catch (reason) {
      setPreviewOpen(false);
      const details = reason instanceof ApiError ? reason.details : undefined;
      if (details?.questionIds) setTab("history");
      else if (details?.orderTestIds) setTab("order");
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  // The session has not been opened yet: the technician starts it, or records that the patient did not come.
  // The API says whether this is its day: a visit starts only on its own day (NS11).
  if (order.status === "scheduled") {
    const isToday = order.nextStep?.code === "start_visit";
    const mayRecordNoShow = order.nextStep?.actions.some(
      (a) => a.key === "record_no_show",
    );
    return (
      <div>
        <PageHeader
          title="Test Result"
          crumbs={[
            { label: "Orders", to: "orders" },
            { label: pName, to: `order-${order.id}` },
            { label: "Test Result" },
          ]}
        />
        <PageBody className="mx-auto max-w-2xl">
          {isToday ? (
            <Banner tone="info" title="Ready to start">
              Start the session when {pName} has arrived. If they did not come,
              record a no-show instead and operations will reschedule.
            </Banner>
          ) : (
            <Banner
              tone="warning"
              title={`This visit is booked for ${fmtUS(order.appointment?.date)}, not today`}
            >
              It can start only on its own day. If {pName} is here now, ask
              operations to move the visit to today.
            </Banner>
          )}
          <div className="mt-4 flex gap-2">
            <Button
              disabled={busy || !isToday}
              onClick={() =>
                run(() => orderApi.start(order.id), "Session started")
              }
            >
              Start session
            </Button>
            <Button
              variant="destructive-outline"
              disabled={busy || !mayRecordNoShow}
              onClick={() =>
                run(async () => {
                  const next = await orderApi.noShow(order.id);
                  navigateTo(`order-${order.id}`);
                  return next;
                }, "No-show recorded")
              }
            >
              Patient did not attend
            </Button>
          </div>
        </PageBody>
      </div>
    );
  }
  if (!inSession && !submitted) {
    return (
      <div>
        <PageHeader
          title="Test Result"
          crumbs={[
            { label: "Orders", to: "orders" },
            { label: pName, to: `order-${order.id}` },
            { label: "Test Result" },
          ]}
        />
        <PageBody className="mx-auto max-w-2xl">
          <Banner tone="info" title="Not open for testing">
            This order is not in a state where results can be entered.
          </Banner>
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => navigateTo(`order-${order.id}`)}
          >
            Back to order
          </Button>
        </PageBody>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Test Result"
        crumbs={[
          { label: "Orders", to: "orders" },
          { label: pName, to: `order-${order.id}` },
          { label: "Test Result" },
        ]}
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
          readOnly ? (
            <Button
              variant="outline"
              onClick={() => navigateTo(`order-${order.id}`)}
            >
              Back to order
            </Button>
          ) : (
            <Button disabled={busy} onClick={trySubmit}>
              Submit
            </Button>
          )
        }
      />
      <PageBody className="mx-auto max-w-4xl">
        {correction && (
          <Banner
            tone="info"
            title={`Sent back by ${correction.sentBackBy} on ${fmtStamp(correction.sentBackAt)}`}
          >
            <p className="whitespace-pre-line">{correction.reason}</p>
            <p className="mt-1">
              Correct{" "}
              {order.tests
                .filter((t) => isTestOpen(order, t.id))
                .map((t) => t.test.name)
                .join(", ")}
              , then sign and submit again. Everything else stays as it was, and
              the patient does not sign again.
            </p>
          </Banner>
        )}
        {submitted && !correction && (
          <Banner tone="success" title="Results submitted">
            Submitted by {order.results!.submittedBy} on{" "}
            {fmtStamp(order.results!.submittedAt)}. The documents are locked,
            and {signerName} signs the report.
          </Banner>
        )}
        <PatientBanner order={order} />
        {tab === "history" && (
          <HistoryTab
            order={order}
            readOnly={readOnly || !!correction}
            patientName={pName}
            techName={def.persona.name}
            onChanged={onChanged}
            onSaved={() => setTab("order")}
          />
        )}
        {tab === "order" && (
          <OrderTab
            order={order}
            readOnly={readOnly}
            patientName={pName}
            techName={def.persona.name}
            onChanged={onChanged}
            onSaved={() => setTab("document")}
          />
        )}
        {tab === "document" && (
          <DocumentTab
            order={order}
            readOnly={readOnly}
            onChanged={onChanged}
          />
        )}
      </PageBody>

      <Dialog
        open={previewOpen}
        onOpenChange={(v) => !busy && setPreviewOpen(v)}
      >
        <DialogContent
          title="Submit results"
          description="Check what will be sent. Signed documents lock on submit."
          className="max-w-xl"
          footer={
            <>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setPreviewOpen(false)}
              >
                Cancel
              </Button>
              <Button disabled={busy} onClick={submit}>
                Confirm Submit
              </Button>
            </>
          }
        >
          <ul className="divide-y divide-hairline text-[12.5px]">
            {!correction && (
              <li className="py-2.5">
                Medical History Information, signed by the patient and
                technician
              </li>
            )}
            <li className="py-2.5">
              {correction
                ? "Corrected Patient Testing Information, signed by you"
                : `Patient Testing Information (${performed.length}/${order.tests.length} tests completed)`}
            </li>
            {order.tests
              .filter((t) => t.status === "declined" && !correction)
              .map((t) => (
                <li key={t.id} className="py-2.5">
                  Declination report ({t.test.cpt} - {t.test.name})
                </li>
              ))}
            <li className="py-2.5">
              <p className="font-medium">Result files</p>
              <ol className="mt-1 space-y-1">
                {performed.map((t, i) => (
                  <li key={t.id}>
                    <span className="text-subtle">
                      {i + 1}. {t.test.code}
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

function PatientBanner({ order }: { order: ApiOrder }) {
  const L = useCatalog();
  const p = L.patientOf(order);
  const rows: [string, React.ReactNode][] = [
    ["Patient name", p ? patientName(p) : "—"],
    ["Practice", L.practice(order.practiceId)?.name],
    ["DOB", p ? fmtUS(p.dob) : "—"],
    ["Provider", L.provider(order.referringProviderId)?.name],
    [
      "Gender",
      p?.sex === "F" ? "Female" : p?.sex === "M" ? "Male" : "Not stated",
    ],
    [
      "Technician",
      L.technician(order.appointment?.technicianId)?.name ?? "Not assigned",
    ],
  ];
  return (
    <section className="rounded-md border border-hairline bg-surface px-5 py-4">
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

/* ------------------------------------------------------------------------ */

interface TabProps {
  order: ApiOrder;
  readOnly: boolean;
  patientName: string;
  techName: string;
  onChanged: (order: ApiOrder) => void;
  onSaved: () => void;
}

function HistoryTab({
  order,
  readOnly,
  patientName,
  techName,
  onChanged,
  onSaved,
}: TabProps) {
  // The order's own questions: a newer list never changes an order that is already submitted.
  const form = order.historyForm;
  const initial = order.medicalHistoryDraft ?? order.results?.medicalHistory;
  const [answers, setAnswers] = React.useState(() =>
    answersFrom(initial?.answers),
  );
  const [patientSig, setPatientSig] = React.useState<string | null>(
    order.historySignatures?.find((s) => s.signerRole === "patient")?.image ??
      null,
  );
  const [techSig, setTechSig] = React.useState<string | null>(
    order.historySignatures?.find((s) => s.signerRole === "technician")
      ?.image ?? null,
  );
  const [tried, setTried] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  if (!form)
    return (
      <Banner tone="warning" title="Questions not available">
        The medical history questions could not be loaded. Reload the page.
      </Banner>
    );

  const missing = missingQuestions(form.questions, answers);

  const save = async () => {
    if (busy) return;
    setTried(true);
    if (missing.length)
      return toast.error(`${missing.length} question(s) need an answer`, {
        description: missing[0].prompt,
      });
    if (!patientSig || !techSig)
      return toast.error("Patient and technician signatures are required", {
        description: "Each person draws their own signature.",
      });
    setBusy(true);
    try {
      const next = await orderApi.saveHistory(
        order.id,
        {
          questionSetId: form.questionSetId,
          questionSetVersion: form.questionSetVersion,
          answers: answersToSend(form.questions, answers),
        },
        [
          { signerName: patientName, signerRole: "patient", image: patientSig },
          { signerName: techName, signerRole: "technician", image: techSig },
        ],
      );
      onChanged(next);
      toast.success("Medical history saved", {
        description: "Next: record each test on the Order tab.",
      });
      onSaved();
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Letterhead title="Medical History Information" />
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <h3 className="mb-4 text-[14px] font-semibold">
          Medical History Information
        </h3>
        <QuestionFields
          name="history"
          questions={form.questions}
          answers={answers}
          onChange={setAnswers}
          readOnly={readOnly}
          showMissing={tried}
        />
      </section>
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <h3 className="mb-3 text-[14px] font-semibold">Signature</h3>
        <div className="grid gap-5 md:grid-cols-2">
          <SignaturePad
            label="Patient Signature"
            signerName={patientName}
            value={patientSig}
            onChange={setPatientSig}
            disabled={readOnly}
            invalid={tried && !patientSig}
          />
          <SignaturePad
            label="Technician Signature"
            signerName={techName}
            value={techSig}
            onChange={setTechSig}
            disabled={readOnly}
            invalid={tried && !techSig}
          />
        </div>
      </section>
      {!readOnly && (
        <div className="flex justify-end">
          <Button disabled={busy} onClick={save}>
            Save
          </Button>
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
  /** The test's own questions and measured values. */
  answers: Answers;
  values: Values;
}

function OrderTab({
  order,
  readOnly,
  patientName,
  techName,
  onChanged,
  onSaved,
}: TabProps) {
  const L = useCatalog();
  const reasons = L.reference?.declineReasons ?? [];
  const [drafts, setDrafts] = React.useState<Record<string, TestDraft>>(() =>
    Object.fromEntries(
      order.tests.map((t) => [
        t.id,
        {
          answer:
            t.status === "performed"
              ? "yes"
              : t.status === "declined" || t.status === "skipped"
                ? "no"
                : "",
          notes: t.notes,
          reason: t.declination?.reason ?? reasons[0] ?? "",
          explanation: t.declination?.explanation ?? "",
          sig: t.declination?.signature.image ?? null,
          answers: answersFrom(t.record?.answers),
          values: valuesFrom(t.record?.values),
        },
      ]),
    ),
  );
  const correction = openCorrection(order);
  // Submitting locks the signatures and moves them to the results. A correction adds a later one.
  const locked = order.results?.testingInfoSignatures;
  const signed = order.testingSignatures ?? locked;
  const latest = (
    from: Signature[] | undefined,
    role: Signature["signerRole"],
  ) => from?.filter((s) => s.signerRole === role).at(-1)?.image ?? null;
  const [patientSig, setPatientSig] = React.useState<string | null>(
    latest(correction ? locked : signed, "patient"),
  );
  const [techSig, setTechSig] = React.useState<string | null>(
    latest(correction ? order.testingSignatures : signed, "technician"),
  );
  const isLocked = (t: OrderTest) => readOnly || !isTestOpen(order, t.id);
  const [tried, setTried] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const upd = (id: string, v: Partial<TestDraft>) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], ...v } }));

  const problems = (t: OrderTest) => {
    const d = drafts[t.id];
    if (!d.answer) return "Choose Yes or No.";
    if (d.answer === "no" && !d.reason)
      return "Choose a reason for the declination.";
    if (d.answer === "no" && !d.explanation.trim())
      return "Add an explanation for the declination.";
    if (d.answer === "no" && !d.sig)
      return "The patient must sign the declination.";
    if (d.answer === "yes" && t.record) {
      const { questions, valueFields } = t.record;
      const open = missingQuestions(questions, d.answers).length;
      if (open) return `${open} question(s) need an answer.`;
      const empty = missingValues(valueFields, d.values);
      if (empty.length) return `Enter ${empty.map((v) => v.label).join(", ")}.`;
    }
    return null;
  };

  const save = async () => {
    if (busy) return;
    setTried(true);
    const open = order.tests.filter((t) => !isLocked(t));
    const bad = open.find((t) => problems(t));
    if (bad) return toast.error(`${bad.test.code}: ${problems(bad)}`);
    if (correction && !techSig) return toast.error("Sign the correction");
    if (!patientSig || !techSig)
      return toast.error("Patient and technician signatures are required", {
        description: "Each person draws their own signature.",
      });
    setBusy(true);
    try {
      let next: ApiOrder = order;
      for (const t of open) {
        const d = drafts[t.id];
        const outcome: OutcomeInput =
          d.answer === "yes"
            ? {
                status: "performed",
                notes: d.notes,
                answers: answersToSend(t.record?.questions ?? [], d.answers),
                values: valuesToSend(t.record?.valueFields ?? [], d.values),
              }
            : {
                status: "declined",
                notes: d.notes,
                declination: {
                  reason: d.reason,
                  explanation: d.explanation,
                  signature: {
                    signerName: patientName,
                    signerRole: "patient",
                    image: d.sig!,
                  },
                },
              };
        next = await orderApi.setOutcome(order.id, t.id, outcome);
        onChanged(next);
      }
      const patientSigns: SignatureInput = {
        signerName: patientName,
        signerRole: "patient",
        image: patientSig,
      };
      next = await orderApi.saveTestingSignatures(order.id, [
        ...(correction ? [] : [patientSigns]),
        { signerName: techName, signerRole: "technician", image: techSig },
      ]);
      onChanged(next);
      toast.success("Patient testing information saved", {
        description: correction
          ? "Next: check the result files, then submit."
          : "Next: upload the result files.",
      });
      onSaved();
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Letterhead title="Patient Testing Information" />
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <h3 className="mb-4 text-[14px] font-semibold">
          Patient Testing Information
        </h3>
        <ul className="space-y-5">
          {order.tests.map((t) => {
            const tt = t.test;
            const d = drafts[t.id];
            const readOnlyTest = isLocked(t);
            const err = tried && !readOnlyTest ? problems(t) : null;
            return (
              <li
                key={t.id}
                className={cn(
                  "rounded-md",
                  err && "bg-rose-50/60 p-2 ring-1 ring-rose-200",
                )}
              >
                <p className="mb-2 text-[13px] font-medium">
                  {tt.testingPrompt}
                </p>
                <YesNo
                  name={`t_${t.id}`}
                  value={d.answer}
                  onChange={(v) => upd(t.id, { answer: v })}
                  disabled={readOnlyTest || !!correction}
                />
                {d.answer === "yes" && !!t.record?.questions.length && (
                  <div className="mt-3 rounded-md border border-hairline bg-slate-50/60 p-3">
                    <QuestionFields
                      name={t.id}
                      questions={t.record.questions}
                      answers={d.answers}
                      onChange={(answers) => upd(t.id, { answers })}
                      readOnly={readOnlyTest}
                      showMissing={tried}
                    />
                  </div>
                )}
                {d.answer === "yes" && !!t.record?.valueFields.length && (
                  <div className="mt-3 space-y-1.5">
                    <p className="text-[13px] font-medium">Measured values</p>
                    <ValueFields
                      name={t.id}
                      fields={t.record.valueFields}
                      values={d.values}
                      onChange={(values) => upd(t.id, { values })}
                      readOnly={readOnlyTest}
                      showMissing={tried}
                    />
                  </div>
                )}
                {d.answer === "yes" && (
                  <Field label={`${tt.code} notes`} optional className="mt-3">
                    <Textarea
                      rows={2}
                      disabled={readOnlyTest}
                      value={d.notes}
                      onChange={(e) => upd(t.id, { notes: e.target.value })}
                      placeholder="Anything the doctor should know about this test"
                    />
                  </Field>
                )}
                {d.answer === "no" && (
                  <div className="mt-3 space-y-3 rounded-md border border-hairline bg-slate-50/60 p-3">
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-accent">
                      Declination report
                    </p>
                    <Field label="Reason">
                      <Select
                        value={d.reason}
                        onValueChange={(v) => upd(t.id, { reason: v })}
                        disabled={readOnlyTest}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {reasons.map((r) => (
                            <SelectItem key={r} value={r}>
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Explanation">
                      <Textarea
                        rows={2}
                        disabled={readOnlyTest}
                        value={d.explanation}
                        onChange={(e) =>
                          upd(t.id, { explanation: e.target.value })
                        }
                        placeholder="What happened, in the patient's words if possible"
                      />
                    </Field>
                    <SignaturePad
                      label="Signature (patient)"
                      signerName={patientName}
                      value={d.sig}
                      onChange={(v) => upd(t.id, { sig: v })}
                      disabled={readOnlyTest}
                    />
                  </div>
                )}
                {err && (
                  <p className="mt-1 text-[11.5px] text-rose-700">{err}</p>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <h3 className="mb-3 text-[14px] font-semibold">Signature</h3>
        <div className="grid gap-5 md:grid-cols-2">
          <SignaturePad
            label="Patient Signature"
            signerName={patientName}
            value={patientSig}
            onChange={setPatientSig}
            disabled={readOnly || !!correction}
            invalid={tried && !patientSig}
          />
          <SignaturePad
            label="Technician Signature"
            signerName={techName}
            value={techSig}
            onChange={setTechSig}
            disabled={readOnly}
            invalid={tried && !techSig}
          />
        </div>
      </section>
      {!readOnly && (
        <div className="flex justify-end">
          <Button disabled={busy} onClick={save}>
            Save
          </Button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function DocumentTab({
  order,
  readOnly,
  onChanged,
}: {
  order: ApiOrder;
  readOnly: boolean;
  onChanged: (order: ApiOrder) => void;
}) {
  const [busyTest, setBusyTest] = React.useState<string | null>(null);
  const pending = order.tests.some((t) => t.status === "pending");
  const performed = order.tests.filter((t) => t.status === "performed");
  const isLocked = (t: OrderTest) => readOnly || !isTestOpen(order, t.id);

  const upload = async (t: OrderTest, file: File) => {
    if (busyTest) return;
    setBusyTest(t.id);
    try {
      onChanged(await orderApi.uploadResult(order.id, t.id, file));
      toast.success("Result uploaded", { description: file.name });
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusyTest(null);
    }
  };
  const remove = async (t: OrderTest, fileId: string) => {
    if (busyTest) return;
    setBusyTest(t.id);
    try {
      onChanged(await orderApi.removeResult(order.id, t.id, fileId));
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusyTest(null);
    }
  };

  return (
    <div className="space-y-4">
      {pending ? (
        <section className="flex flex-col items-center gap-2 rounded-md border border-hairline bg-surface px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-rose-50 text-accent">
            <Ban className="size-7" />
          </span>
          <p className="text-[15px] font-semibold">Not allowed yet</p>
          <p className="max-w-sm text-[12.5px] text-subtle">
            Please perform all the tests before attaching documents. Record each
            test as performed or declined on the Order tab.
          </p>
        </section>
      ) : (
        <section className="rounded-md border border-hairline bg-surface px-5 py-4">
          <h3 className="mb-4 text-[14px] font-semibold">Upload Document</h3>
          {performed.length === 0 && (
            <p className="text-[12.5px] text-subtle">
              Every test was declined, so there are no result files to upload.
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {performed.map((t, i) => (
              <div key={t.id}>
                <p className="mb-2 text-[13px] font-medium">
                  {i + 1}. {t.test.code.toUpperCase()}
                  {t.resultFiles.length === 0 && (
                    <span className="ml-2 text-[11px] font-normal text-accent">
                      Required
                    </span>
                  )}
                </p>
                {!isLocked(t) && (
                  <FileDrop
                    compact
                    maxMb={MAX_FILE_MB}
                    disabled={busyTest !== null}
                    onFile={(_, raw) => raw && upload(t, raw)}
                  />
                )}
                {busyTest === t.id && (
                  <p className="mt-1 text-[12px] text-subtle">Working…</p>
                )}
                <FileList
                  files={t.resultFiles.map((f) => ({
                    id: f.id,
                    name: f.fileName,
                  }))}
                  onRemove={
                    isLocked(t) || busyTest ? undefined : (id) => remove(t, id)
                  }
                  onOpen={(id) =>
                    window.open(
                      resultFileUrl(order.id, t.id, id),
                      "_blank",
                      "noopener",
                    )
                  }
                />
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1 text-[11.5px] text-subtle">
            <ExternalLink className="size-3" /> PDF only, up to {MAX_FILE_MB} MB
            each.
          </p>
        </section>
      )}
    </div>
  );
}
