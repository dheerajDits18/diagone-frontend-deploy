"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Save, X } from "lucide-react";
import { toast } from "sonner";
import type { Icd10Code, ISODate, OrderDocument } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { navigateTo, useLeaveGuard } from "@/context/Router";
import { ApiError, api, describeApiError } from "@/lib/api";
import type { ApiOrder, LocationSuggestions } from "@/lib/api-types";
import { orderApi, useOrder, type OrderInput } from "@/lib/orders-api";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Banner } from "@/components/shared/Section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { StepPatient } from "./wizard/StepPatient";
import { StepOrder } from "./wizard/StepOrder";
import { StepAppointment } from "./wizard/StepAppointment";
import { StepDocuments } from "./wizard/StepDocuments";
import { StepReview } from "./wizard/StepReview";
import {
  OrderSummary,
  SectionLabel,
  WizardStepper,
  type StepDef,
} from "./wizard/WizardChrome";
import { useAvailability } from "./useAvailability";

const STEPS: StepDef[] = [
  { title: "Patient", description: "Find or add a patient" },
  { title: "Order", description: "Provider, tests and codes" },
  { title: "Appointment", description: "Location, date and time" },
  { title: "Documents", description: "Supporting files" },
  { title: "Review", description: "Check and submit" },
];
const STEP_TITLES = [
  "Find or add a patient",
  "Order information",
  "Appointment information",
  "Upload documents",
  "Review patient order",
];
const STEP_INTRO = [
  "Search the practice's patients or add a new one, then check their details.",
  "Who requested the order, which tests, and why.",
  "Nearest Diagone location in the practice's state first. The time is held until insurance is verified.",
  "Attach supporting documents. They are saved with the draft.",
  "Check everything before submitting.",
];
const LAST_STEP = STEPS.length - 1;

/**
 * The portal order form. Everything is saved through the API: a draft is created on the first save, edited
 * with its version after that, and submitted by id, so pressing Submit twice never makes two orders.
 */
export function NewOrderWizard({ draftId }: { draftId?: string }) {
  const catalog = useCatalog();
  const draft = useOrder(draftId);
  const notDraft =
    draft.status === "ready" &&
    draft.order !== null &&
    draft.order.status !== "draft";

  React.useEffect(() => {
    if (notDraft && draft.order) navigateTo(`order-${draft.order.id}`);
  }, [notDraft, draft.order]);

  let gate: React.ReactNode = null;
  if (catalog.status === "error")
    gate = (
      <ErrorState
        message={catalog.error ?? "The order data could not be loaded."}
        onRetry={catalog.reload}
      />
    );
  else if (catalog.status !== "ready") gate = <LoadingState />;
  else if (draftId && draft.status === "error")
    gate = (
      <ErrorState
        message={draft.error ?? "The draft could not be loaded."}
        onRetry={draft.reload}
      />
    );
  else if (draftId && draft.status === "notfound")
    gate = (
      <ErrorState message="This draft was not found, or you do not have access to it." />
    );
  else if (draftId && (draft.status !== "ready" || notDraft))
    gate = <LoadingState />;
  if (gate) return <div className="bg-canvas">{gate}</div>;

  return (
    <WizardForm
      key={draft.order?.id ?? "new"}
      initial={draft.order ?? undefined}
    />
  );
}

function WizardForm({ initial }: { initial?: ApiOrder }) {
  const { role, def } = useAuth();
  const catalog = useCatalog();
  const clinicSide = role === "clinic" || role === "doctor";

  const [step, setStep] = React.useState(0);
  const [practiceId, setPracticeId] = React.useState(
    initial?.practiceId ??
      (clinicSide
        ? (catalog.practices[0]?.id ?? def.persona.scopeId ?? "")
        : ""),
  );
  const [patientId, setPatientId] = React.useState(initial?.patientId ?? "");
  const [providerId, setProviderId] = React.useState(
    initial?.referringProviderId ??
      (role === "doctor" ? (def.persona.referringProviderId ?? "") : ""),
  );
  const [locPick, setLocPick] = React.useState(
    initial?.practiceLocationId ?? "",
  );
  const [testIds, setTestIds] = React.useState<string[]>(() => {
    if (initial) return initial.tests.map((t) => t.testId);
    const practice = clinicSide ? catalog.practices[0] : undefined;
    return (
      practice?.customPanel
        .filter(
          (c) =>
            c.defaultSelected &&
            c.inPanel &&
            catalog.reference?.testCatalog.some(
              (t) => t.id === c.testId && t.isActive,
            ),
        )
        .map((c) => c.testId) ?? []
    );
  });
  const [codes, setCodes] = React.useState<Icd10Code[]>(
    initial?.diagnosisCodes ?? [],
  );
  const [diagonePick, setDiagonePick] = React.useState(
    initial?.diagoneLocationId ?? "",
  );
  const [datePick, setDatePick] = React.useState<ISODate | "">(
    initial?.appointment?.date ?? "",
  );
  const [windowId, setWindowId] = React.useState(
    initial?.appointment?.windowId ?? "",
  );
  const [note, setNote] = React.useState(initial?.clinicalNote ?? "");
  const [tried, setTried] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  // Where the person was heading when the menu, search or a link asked to leave; null for Cancel.
  const [leaveTo, setLeaveTo] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<null | "draft" | "submit">(null);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [savedId, setSavedId] = React.useState<string | null>(
    initial?.id ?? null,
  );
  const [documents, setDocuments] = React.useState<OrderDocument[]>(
    initial?.documents ?? [],
  );
  const [docBusy, setDocBusy] = React.useState(false);
  const busyRef = React.useRef(false);
  // The saved draft's id and version. A ref, so a second click can never create a second order.
  const savedRef = React.useRef<{ id: string; version: number } | null>(
    initial ? { id: initial.id, version: initial.version } : null,
  );

  const practice = catalog.practice(practiceId);
  const patient = catalog.patient(patientId);
  const provider = catalog.provider(providerId);
  const practiceLocationId =
    locPick && practice?.locations.some((l) => l.id === locPick)
      ? locPick
      : (practice?.locations[0]?.id ?? "");
  const selfPay = !!patient && !patient.insurance;

  /* ------- locations and free times, both from the API ------- */
  const [suggested, setSuggested] = React.useState<{
    forLocation: string;
    items: LocationSuggestions["items"];
    error: string | null;
  }>({ forLocation: "", items: [], error: null });
  React.useEffect(() => {
    if (!practiceLocationId) return;
    let active = true;
    api
      .get<LocationSuggestions>("scheduling/suggestions", {
        practiceLocationId,
        limit: 10,
      })
      .then(
        (r) =>
          active &&
          setSuggested({
            forLocation: practiceLocationId,
            items: r.items,
            error: null,
          }),
      )
      .catch(
        (reason: unknown) =>
          active &&
          setSuggested({
            forLocation: practiceLocationId,
            items: [],
            error: describeApiError(reason, "Locations could not be loaded."),
          }),
      );
    return () => {
      active = false;
    };
  }, [practiceLocationId]);
  const suggestions =
    suggested.forLocation === practiceLocationId ? suggested.items : [];
  const diagoneLocationId = diagonePick || suggestions[0]?.location.id || "";

  const availability = useAvailability(diagoneLocationId, testIds);
  const openDates = availability.days
    .filter((d) => !d.tooSoon && d.windows.some((w) => w.available))
    .map((d) => d.date);
  // Until the user picks, the first free date is preselected.
  const date: ISODate | "" =
    datePick ||
    (step >= 2 && availability.status === "ready" ? (openDates[0] ?? "") : "");
  const chosenWindow = availability.days
    .find((d) => d.date === date)
    ?.windows.find((w) => w.windowId === windowId);

  /* ------- validation, named per step ------- */
  const stepErrors = (s: number): string[] => {
    const e: string[] = [];
    if (s === 0) {
      if (!practiceId) e.push("Select the practice this order is for.");
      if (!patientId) e.push("Select or add a patient.");
    }
    if (s === 1) {
      if (!providerId) e.push("Select who requested the order.");
      if (!testIds.length) e.push("Select at least one test.");
      if (!codes.length) e.push("Add at least one diagnostic code.");
    }
    if (s === 2) {
      if (!diagoneLocationId) e.push("Select a location.");
      if (!date || !windowId) e.push("Select a date and time.");
      else if (availability.status === "ready" && !chosenWindow?.available)
        e.push("That time is no longer available. Pick another.");
    }
    return e;
  };
  const errs = stepErrors(step);

  /* ------- saving ------- */
  const input = (creating: boolean): OrderInput => ({
    ...(creating ? { practiceId } : {}),
    practiceLocationId,
    referringProviderId: providerId,
    patientId,
    diagoneLocationId,
    testIds,
    diagnosisCodes: codes,
    clinicalNote: note,
    insurancePaymentType: selfPay ? "self_pay" : "insurance",
    ...(date && windowId ? { appointment: { date, windowId } } : {}),
  });

  /** Creates the draft the first time and edits it afterwards. Returns the saved order. */
  const persist = async (): Promise<ApiOrder> => {
    const saved = savedRef.current;
    let order: ApiOrder;
    if (!saved) order = await orderApi.create(input(true));
    else {
      try {
        order = await orderApi.update(saved.id, saved.version, input(false));
      } catch (reason) {
        if (reason instanceof ApiError && reason.code === "VERSION_CONFLICT") {
          // Take the newer version so the next save can go through; what was typed stays on screen.
          const latest = await api.get<ApiOrder>(`orders/${saved.id}`);
          savedRef.current = { id: latest.id, version: latest.version };
        }
        throw reason;
      }
    }
    savedRef.current = { id: order.id, version: order.version };
    setSavedId(order.id);
    setDocuments(order.documents);
    return order;
  };

  const run = async (kind: "draft" | "submit", work: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(kind);
    setServerError(null);
    try {
      await work();
    } catch (reason) {
      const message = describeApiError(
        reason,
        kind === "submit"
          ? "The order could not be submitted."
          : "The draft could not be saved.",
      );
      setServerError(message);
      toast.error(
        kind === "submit" ? "Order not submitted" : "Draft not saved",
        { description: message },
      );
      if (
        reason instanceof ApiError &&
        (reason.code === "SLOT_UNAVAILABLE" ||
          reason.code === "WINDOW_TOO_SOON")
      ) {
        // The time has gone: show fresh times and ask for another.
        setWindowId("");
        setDatePick("");
        availability.reload();
        setStep(2);
      }
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const saveDraft = () => {
    const missing: string[] = [];
    if (!patientId) missing.push("a patient");
    if (!providerId) missing.push("who requested the order");
    if (!testIds.length) missing.push("at least one test");
    if (!diagoneLocationId) missing.push("a location");
    if (missing.length)
      return toast.error("Not enough to save a draft", {
        description: `Choose ${missing.join(", ")} first.`,
      });
    void run("draft", async () => {
      const order = await persist();
      toast.success("Saved as draft", {
        description: `${order.orderNumber} is in your orders list.`,
      });
      navigateTo("orders");
    });
  };

  const submit = () => {
    for (let s = 0; s <= 2; s++) {
      const e = stepErrors(s);
      if (e.length) {
        setStep(s);
        setTried(true);
        return toast.error("Some details are missing", { description: e[0] });
      }
    }
    void run("submit", async () => {
      const saved = await persist();
      const order = await orderApi.submit(saved.id);
      toast.success("Order submitted", {
        description: `${order.orderNumber}: the time is held while Diagone verifies insurance.`,
      });
      navigateTo(`order-${order.id}`);
    });
  };

  const goNext = () => {
    setTried(true);
    if (errs.length) return;
    setTried(false);
    // Documents attach to a saved order, so the draft is saved before that step opens.
    if (step === 2) {
      void run("draft", async () => {
        await persist();
        setStep(3);
      });
      return;
    }
    if (step < LAST_STEP) setStep(step + 1);
    else submit();
  };

  const tests = testIds
    .map((id) => catalog.test(id))
    .filter((t): t is NonNullable<typeof t> => !!t);
  const locationName =
    suggestions.find((s) => s.location.id === diagoneLocationId)?.location
      .name ?? catalog.location(diagoneLocationId)?.name;
  const exit = () => navigateTo(leaveTo ?? "orders");
  // The menu stays visible here, so leaving through it asks first, like Cancel.
  const guard = React.useCallback((to: string) => {
    setLeaveTo(to);
    setCancelOpen(true);
    return false;
  }, []);
  useLeaveGuard(guard);
  const disabled = busy !== null || docBusy;

  const nextLabel =
    busy === "submit"
      ? "Submitting…"
      : busy === "draft" && step === 2
        ? "Saving…"
        : step === 3
          ? "Review order"
          : step === LAST_STEP
            ? "Submit order"
            : "Next";

  return (
    <div className="flex min-h-[calc(100vh-72px)] flex-col bg-canvas">
      <PageHeader
        title="Create patient order"
        crumbs={[
          { label: "Orders" },
          {
            label: patient
              ? `${patient.firstName} ${patient.lastName}`
              : "New order",
          },
        ]}
        meta={
          savedId ? (
            <Badge tone="teal" dot>
              Draft
            </Badge>
          ) : undefined
        }
        actions={
          <>
            <Button
              variant="ghost"
              disabled={disabled}
              onClick={() => {
                setLeaveTo(null);
                setCancelOpen(true);
              }}
            >
              <X /> Cancel
            </Button>
            <Button variant="outline" disabled={disabled} onClick={saveDraft}>
              <Save /> {busy === "draft" ? "Saving…" : "Save as draft"}
            </Button>
          </>
        }
      />

      <div className="flex-1 space-y-5 px-4 pb-6 pt-4 md:px-7 md:pt-5">
        <WizardStepper
          steps={STEPS}
          current={step}
          disabled={disabled}
          onGoBack={setStep}
        />

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="min-w-0">
                <SectionLabel className="text-primary-text">
                  Step {step + 1} of {STEPS.length}
                </SectionLabel>
                <h2 className="font-display mt-0.5 text-lg font-bold text-ink md:text-xl">
                  {STEP_TITLES[step]}
                </h2>
                <p className="text-[12.5px] text-subtle">{STEP_INTRO[step]}</p>
              </div>
            </div>
            {serverError && (
              <Banner
                tone="danger"
                title={
                  busy === null
                    ? "The last action did not go through"
                    : "Working…"
                }
              >
                {serverError}
              </Banner>
            )}
            {tried && errs.length > 0 && (
              <Banner tone="danger" title="Please complete this step">
                <ul className="list-disc pl-4">
                  {errs.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </Banner>
            )}
            {step === 0 && (
              <StepPatient
                practiceId={practiceId}
                setPracticeId={setPracticeId}
                lockPractice={clinicSide}
                patientId={patientId}
                setPatientId={setPatientId}
              />
            )}
            {step === 1 && practice && (
              <StepOrder
                practiceId={practiceId}
                providerId={providerId}
                setProviderId={setProviderId}
                practiceLocationId={practiceLocationId}
                setPracticeLocationId={setLocPick}
                testIds={testIds}
                setTestIds={setTestIds}
                codes={codes}
                setCodes={setCodes}
              />
            )}
            {step === 2 && (
              <StepAppointment
                suggestions={suggestions}
                suggestionsError={
                  suggested.forLocation === practiceLocationId
                    ? suggested.error
                    : null
                }
                locationId={diagoneLocationId}
                setLocationId={(v) => {
                  setDiagonePick(v);
                  setDatePick("");
                  setWindowId("");
                }}
                date={date}
                setDate={(d) => {
                  setDatePick(d);
                  setWindowId("");
                }}
                windowId={windowId}
                setWindowId={setWindowId}
                availability={availability}
                testIds={testIds}
              />
            )}
            {step === 3 && savedId && (
              <StepDocuments
                orderId={savedId}
                documents={documents}
                onBusy={setDocBusy}
                onChanged={(order) => {
                  savedRef.current = { id: order.id, version: order.version };
                  setDocuments(order.documents);
                }}
              />
            )}
            {step === 4 && patient && (
              <StepReview
                patient={patient}
                provider={provider}
                locationName={locationName}
                date={date}
                window={chosenWindow}
                tests={tests}
                codes={codes}
                documents={documents}
                note={note}
                setNote={setNote}
                onEdit={setStep}
              />
            )}
          </div>

          <aside className="lg:sticky lg:top-[92px]">
            <OrderSummary
              patient={patient}
              practiceName={practice?.name}
              practiceLocationName={
                practice && practice.locations.length > 1
                  ? practice.locations.find((l) => l.id === practiceLocationId)
                      ?.name
                  : undefined
              }
              provider={provider}
              tests={tests}
              codes={codes}
              locationName={locationName}
              date={date}
              window={chosenWindow}
              documents={documents}
              savedId={savedId}
            />
          </aside>
        </div>
      </div>

      <footer className="sticky bottom-0 z-20 border-t border-hairline bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
        <div className="flex items-center gap-3 px-4 py-3 md:px-7">
          <Button
            variant="outline"
            disabled={disabled || step === 0}
            onClick={() => setStep(step - 1)}
          >
            <ArrowLeft /> Back
          </Button>
          <span className="num mx-auto text-[13px] text-subtle">
            Step {step + 1} of {STEPS.length}
          </span>
          <Button onClick={goNext} disabled={disabled}>
            {nextLabel}
            {step === LAST_STEP ? <CheckCircle2 /> : <ArrowRight />}
          </Button>
        </div>
      </footer>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent
          title="Leave this order?"
          description="Changes you have not saved will be lost. Save as draft to keep them."
          footer={
            <>
              <Button variant="outline" onClick={() => setCancelOpen(false)}>
                Keep editing
              </Button>
              <Button
                variant="outline-primary"
                disabled={disabled}
                onClick={saveDraft}
              >
                Save as Draft
              </Button>
              <Button variant="destructive" disabled={disabled} onClick={exit}>
                Discard
              </Button>
            </>
          }
        >
          <p className="text-[12.5px] text-muted">
            {savedId
              ? `${savedId} stays in your orders as a draft, as last saved.`
              : "Nothing has been sent to Diagone yet."}
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
