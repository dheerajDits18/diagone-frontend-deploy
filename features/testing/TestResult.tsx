"use client";

import * as React from "react";
import { Ban, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import type { OrderTest } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { navigateTo } from "@/context/Router";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import { orderApi, resultFileUrl, type OutcomeInput } from "@/lib/orders-api";
import { patientName } from "@/lib/order-status";
import { fmtStamp, fmtUS } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Tab = "history" | "order" | "document";
type Answers = Record<string, { value: string; explanation?: string }>;
const EXCLUSIVE = [
  "Does not apply",
  "None of the above",
  "I do not have imbalance",
];
/** Result files go through the web server, which allows 4 MB. */
const MAX_FILE_MB = 4;

interface Props {
  order: ApiOrder;
  onChanged: (order: ApiOrder) => void;
}

/**
 * The technician's screen, on the API. The session is opened with a button (the API sets the status),
 * every save goes to the API, and the order shown is always the one the API returned. Signatures are
 * drawn by hand. Nothing here is kept in the browser's storage.
 */
export function TestResult({ order, onChanged }: Props) {
  const { def } = useAuth();
  const L = useCatalog();
  const patient = L.patientOf(order);
  const pName = patient ? patientName(patient) : "Patient";
  const [tab, setTab] = React.useState<Tab>("history");
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const inSession = order.status === "test_in_progress";
  const submitted = !!order.results?.submittedAt;
  const readOnly = !inSession;
  const performed = order.tests.filter((t) => t.status === "performed");
  const historyDone =
    !!order.medicalHistoryDraft && (order.historySignatures?.length ?? 0) >= 2;
  const orderDone =
    order.tests.every((t) => t.status !== "pending") &&
    (order.testingSignatures?.length ?? 0) >= 2;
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
      return toast.error("Record every test and sign the testing information");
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
      toast.success("Results submitted", {
        description: "The doctor has been notified to finalize the report.",
      });
      navigateTo(`order-${order.id}`);
    } catch (reason) {
      setPreviewOpen(false);
      const ids =
        reason instanceof ApiError ? reason.details?.questionIds : undefined;
      if (Array.isArray(ids) && ids.length) setTab("history");
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  // The session has not been opened yet: the technician starts it, or records that the patient did not come.
  if (order.status === "scheduled") {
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
          <Banner tone="info" title="Ready to start">
            Start the session when {pName} has arrived. If they did not come,
            record a no-show instead and operations will reschedule.
          </Banner>
          <div className="mt-4 flex gap-2">
            <Button
              disabled={busy}
              onClick={() =>
                run(() => orderApi.start(order.id), "Session started")
              }
            >
              Start session
            </Button>
            <Button
              variant="destructive-outline"
              disabled={busy}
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
        {submitted && (
          <Banner tone="success" title="Results submitted">
            Submitted by {order.results!.submittedBy} on{" "}
            {fmtStamp(order.results!.submittedAt)}. The documents are locked;
            the doctor has been notified.
          </Banner>
        )}
        <PatientBanner order={order} />
        {tab === "history" && (
          <HistoryTab
            order={order}
            readOnly={readOnly}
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
            <li className="py-2.5">
              Medical History Information, signed by the patient and technician
            </li>
            <li className="py-2.5">
              Patient Testing Information ({performed.length}/
              {order.tests.length} tests completed)
            </li>
            {order.tests
              .filter((t) => t.status === "declined")
              .map((t) => (
                <li key={t.id} className="py-2.5">
                  Declination report ({L.test(t.testId)?.cpt} -{" "}
                  {L.test(t.testId)?.name})
                </li>
              ))}
            <li className="py-2.5">
              <p className="font-medium">Result files</p>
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
  const L = useCatalog();
  const set = L.reference?.medicalHistorySet ?? null;
  const initial = order.medicalHistoryDraft ?? order.results?.medicalHistory;
  const [answers, setAnswers] = React.useState<Answers>(() =>
    Object.fromEntries(
      (initial?.answers ?? []).map((a) => [
        a.questionId,
        { value: a.value, explanation: a.explanation },
      ]),
    ),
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

  if (!set)
    return (
      <Banner tone="warning" title="Questions not available">
        The medical history questions could not be loaded. Reload the page.
      </Banner>
    );

  const visible = set.questions.filter(
    (q) =>
      !q.showIf ||
      (answers[q.showIf.questionId]?.value ?? "")
        .split("|")
        .includes(q.showIf.value),
  );
  const missing = visible.filter(
    (q) =>
      q.required &&
      (!answers[q.id]?.value ||
        (q.explainWhenYes &&
          answers[q.id]?.value === "yes" &&
          !answers[q.id]?.explanation?.trim())),
  );
  const setAnswer = (
    id: string,
    v: Partial<{ value: string; explanation: string }>,
  ) =>
    setAnswers((a) => ({
      ...a,
      [id]: {
        ...a[id],
        value: v.value ?? a[id]?.value ?? "",
        explanation: v.explanation ?? a[id]?.explanation,
      },
    }));
  const toggleMulti = (id: string, opt: string, on: boolean) => {
    const cur = (answers[id]?.value ?? "").split("|").filter(Boolean);
    let next = on ? [...cur, opt] : cur.filter((x) => x !== opt);
    if (on && EXCLUSIVE.includes(opt)) next = [opt];
    else if (on) next = next.filter((x) => !EXCLUSIVE.includes(x));
    setAnswer(id, { value: next.join("|") });
  };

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
          questionSetId: set.id,
          questionSetVersion: set.version,
          answers: visible
            .filter((q) => answers[q.id]?.value)
            .map((q) => ({
              questionId: q.id,
              value: answers[q.id].value,
              ...(answers[q.id].explanation
                ? { explanation: answers[q.id].explanation }
                : {}),
            })),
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
        <ol className="space-y-5">
          {visible.map((q, i) => {
            const a = answers[q.id];
            const bad = tried && missing.includes(q);
            return (
              <li
                key={q.id}
                className={cn(
                  "rounded-md",
                  bad && "bg-rose-50/60 p-2 ring-1 ring-rose-200",
                )}
              >
                <p className="mb-2 text-[13px] font-medium">
                  {i + 1}. {q.prompt}
                </p>
                {q.type === "yes_no" && (
                  <YesNo
                    name={q.id}
                    value={a?.value ?? ""}
                    onChange={(v) => setAnswer(q.id, { value: v })}
                    disabled={readOnly}
                  />
                )}
                {q.type === "single_choice" && (
                  <RadioGroup
                    name={q.id}
                    value={a?.value ?? ""}
                    onChange={(v) => setAnswer(q.id, { value: v })}
                    options={q.options!.map((o) => ({ value: o, label: o }))}
                    disabled={readOnly}
                  />
                )}
                {q.type === "multi_choice" && (
                  <div className="grid gap-x-5 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {q.options!.map((o) => (
                      <label
                        key={o}
                        className="flex items-center gap-2 text-[12.5px]"
                      >
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={(a?.value ?? "").split("|").includes(o)}
                          onChange={(e) =>
                            toggleMulti(q.id, o, e.target.checked)
                          }
                          className="size-3.5 accent-[#0b6a9a]"
                        />
                        {o}
                      </label>
                    ))}
                  </div>
                )}
                {q.type === "text" && (
                  <Textarea
                    rows={2}
                    disabled={readOnly}
                    value={a?.value ?? ""}
                    onChange={(e) => setAnswer(q.id, { value: e.target.value })}
                  />
                )}
                {q.explainWhenYes && a?.value === "yes" && (
                  <Textarea
                    className="mt-2"
                    rows={2}
                    disabled={readOnly}
                    placeholder={q.explainPrompt ?? "Please describe"}
                    value={a.explanation ?? ""}
                    onChange={(e) =>
                      setAnswer(q.id, { explanation: e.target.value })
                    }
                  />
                )}
                {bad && (
                  <p className="mt-1 text-[11.5px] text-rose-700">
                    This question needs an answer.
                  </p>
                )}
              </li>
            );
          })}
        </ol>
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
        },
      ]),
    ),
  );
  const [patientSig, setPatientSig] = React.useState<string | null>(
    order.testingSignatures?.find((s) => s.signerRole === "patient")?.image ??
      null,
  );
  const [techSig, setTechSig] = React.useState<string | null>(
    order.testingSignatures?.find((s) => s.signerRole === "technician")
      ?.image ?? null,
  );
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
    return null;
  };

  const save = async () => {
    if (busy) return;
    setTried(true);
    const bad = order.tests.find((t) => problems(t));
    if (bad)
      return toast.error(`${L.test(bad.testId)?.code}: ${problems(bad)}`);
    if (!patientSig || !techSig)
      return toast.error("Patient and technician signatures are required", {
        description: "Each person draws their own signature.",
      });
    setBusy(true);
    try {
      let next: ApiOrder = order;
      for (const t of order.tests) {
        const d = drafts[t.id];
        const outcome: OutcomeInput =
          d.answer === "yes"
            ? { status: "performed", notes: d.notes }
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
      next = await orderApi.saveTestingSignatures(order.id, [
        { signerName: patientName, signerRole: "patient", image: patientSig },
        { signerName: techName, signerRole: "technician", image: techSig },
      ]);
      onChanged(next);
      toast.success("Patient testing information saved", {
        description: "Next: upload the result files.",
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
            const tt = L.test(t.testId);
            const d = drafts[t.id];
            const err = tried ? problems(t) : null;
            return (
              <li
                key={t.id}
                className={cn(
                  "rounded-md",
                  err && "bg-rose-50/60 p-2 ring-1 ring-rose-200",
                )}
              >
                <p className="mb-2 text-[13px] font-medium">
                  {tt?.testingPrompt ?? tt?.name}
                </p>
                <YesNo
                  name={`t_${t.id}`}
                  value={d.answer}
                  onChange={(v) => upd(t.id, { answer: v })}
                  disabled={readOnly}
                />
                {d.answer === "yes" && (
                  <Field label={`${tt?.code} notes`} optional className="mt-3">
                    <Textarea
                      rows={2}
                      disabled={readOnly}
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
                        disabled={readOnly}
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
                        disabled={readOnly}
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
                      disabled={readOnly}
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

function DocumentTab({
  order,
  readOnly,
  onChanged,
}: {
  order: ApiOrder;
  readOnly: boolean;
  onChanged: (order: ApiOrder) => void;
}) {
  const L = useCatalog();
  const [busyTest, setBusyTest] = React.useState<string | null>(null);
  const pending = order.tests.some((t) => t.status === "pending");
  const performed = order.tests.filter((t) => t.status === "performed");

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
                  {i + 1}. {L.test(t.testId)?.code.toUpperCase()}
                  {t.resultFiles.length === 0 && (
                    <span className="ml-2 text-[11px] font-normal text-accent">
                      Required
                    </span>
                  )}
                </p>
                {!readOnly && (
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
                    readOnly || busyTest ? undefined : (id) => remove(t, id)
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
