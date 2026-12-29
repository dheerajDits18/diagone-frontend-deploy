"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  Minus,
  Pencil,
  Phone,
  Plus,
  Printer,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  DocumentKind,
  Icd10Code,
  IntakeItem,
  ISODate,
  Order,
  OrderDocument,
  Patient,
} from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { Field, NoteEditor } from "@/components/shared/Form";
import { FileDrop, FileList } from "@/components/shared/FileDrop";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  PatientForm,
  blankPatient,
  patientErrors,
  type PatientDraft,
} from "@/features/orders/PatientForm";
import { DOC_LABEL } from "@/features/orders/Documents";
import {
  backgroundBookings,
  diagoneLocations,
  icd10Library,
  technicianLeave,
  technicians,
  testCatalog,
} from "@/mockData";
import { orderTestInfo } from "@/mockData/tests";
import {
  buildOccupancy,
  eligibleTechnicians,
  freeTechnicians,
  HOLD_RULES,
  suggestLocations,
  TIME_WINDOWS,
  windowById,
  windowCapacity,
} from "@/lib/scheduling";
import {
  addBusinessDays,
  addDays,
  DEMO_TODAY,
  demoNowStamp,
  fmtTime,
  fmtUS,
  isBusinessDay,
} from "@/lib/dates";
import { cn, initials, uid } from "@/lib/utils";
import { MONTH_NAMES } from "@/features/schedule/scheduleData";

const STEPS = [
  "Find or add a patient",
  "Order information",
  "Appointment information",
  "Upload documents",
  "Review patient order",
];
type UploadKind = Extract<
  DocumentKind,
  "demographics" | "insurance_card" | "hearing_test" | "office_notes"
>;
const UPLOADS: { kind: UploadKind; required: boolean }[] = [
  { kind: "demographics", required: true },
  { kind: "insurance_card", required: true },
  { kind: "hearing_test", required: false },
  { kind: "office_notes", required: false },
];

/**
 * Fax and email referrals still use sample data: the fax screens are hidden for the demo and
 * out of scope (see docs/frd.md). The portal order form is features/orders/NewOrderWizard.tsx.
 */
export function FaxOrderWizard({
  draftId,
  intake,
}: {
  draftId?: string;
  intake?: IntakeItem;
}) {
  const { role, def } = useAuth();
  const data = useData();
  const existing = draftId
    ? data.orders.find((o) => o.id === draftId)
    : undefined;
  const faxMode = !!intake;
  const clinicSide = role === "clinic" || role === "doctor";

  const [orderId] = React.useState(() => existing?.id ?? data.nextOrderId());
  const [step, setStep] = React.useState(0);
  const [practiceId, setPracticeId] = React.useState(
    existing?.practiceId ??
      (clinicSide ? def.persona.scopeId : (intake?.matchedPracticeId ?? "")),
  );
  const practice = data.practices.find((p) => p.id === practiceId);
  const [patientId, setPatientId] = React.useState(existing?.patientId ?? "");
  const [providerPick, setProviderId] = React.useState(
    existing?.referringProviderId ??
      (role === "doctor" ? def.persona.referringProviderId! : ""),
  );
  const [testIds, setTestIds] = React.useState<string[]>(
    () =>
      existing?.tests.map((t) => t.testId) ??
      intake?.extracted.tests ??
      practice?.customPanel
        .filter((c) => c.defaultSelected)
        .map((c) => c.testId) ??
      [],
  );
  const [codes, setCodes] = React.useState<Icd10Code[]>(
    existing?.diagnosisCodes ??
      (intake
        ? icd10Library.filter((c) =>
            intake.extracted.diagnosis.startsWith(c.code),
          )
        : []),
  );
  const [locationPick, setLocationId] = React.useState(
    existing?.diagoneLocationId ?? "",
  );
  const [datePick, setDate] = React.useState<ISODate | "">(
    existing?.appointment?.date ?? "",
  );
  const [windowId, setWindowId] = React.useState(
    existing?.appointment?.windowId ?? "",
  );
  const [techPick, setTechId] = React.useState("");
  const [docs, setDocs] = React.useState<OrderDocument[]>(
    existing?.documents ?? [],
  );
  const [note, setNote] = React.useState(existing?.clinicalNote ?? "");
  const [tried, setTried] = React.useState(false);
  const [missingOpen, setMissingOpen] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);

  const patient = data.patients.find((p) => p.id === patientId);
  const practiceLoc = practice?.locations[0];
  const providers = data.providers.filter((p) => p.practiceId === practiceId);

  // A matched fax pre-selects its referring provider.
  const providerId =
    providerPick ||
    (intake
      ? (providers.find((p) => p.name === intake.extracted.referringProvider)
          ?.id ?? "")
      : "");

  const suggestions = React.useMemo(
    () =>
      practiceLoc
        ? suggestLocations(
            { geo: practiceLoc.geo, state: practiceLoc.address.state },
            diagoneLocations,
          )
        : [],
    [practiceLoc],
  );
  const locationId = locationPick || suggestions[0]?.location.id || "";

  /* ------- availability ------- */
  const occ = React.useMemo(
    () => buildOccupancy(data.orders, backgroundBookings, orderId),
    [data.orders, orderId],
  );
  const minDate =
    faxMode || role === "operations"
      ? addBusinessDays(DEMO_TODAY, 1)
      : addBusinessDays(DEMO_TODAY, HOLD_RULES.portalMinLeadBusinessDays);
  const availability = React.useCallback(
    (d: ISODate) => {
      if (!locationId || !isBusinessDay(d) || d < minDate) return [];
      const techs = eligibleTechnicians(
        technicians,
        locationId,
        testIds,
        technicianLeave,
        d,
      );
      const configs = data.slotConfigs.filter(
        (c) =>
          c.locationId === locationId && c.startDate <= d && c.endDate >= d,
      );
      const published = new Set(configs.flatMap((c) => c.windows));
      return TIME_WINDOWS.filter((w) => published.has(w.id)).map((w) => ({
        w,
        cap: windowCapacity(occ, techs, locationId, d, w.id),
        techs: freeTechnicians(occ, techs, d, w.id),
      }));
    },
    [locationId, testIds, occ, minDate, data.slotConfigs],
  );
  const dayOpen = (d: ISODate) => availability(d).some((x) => x.cap > 0);
  const skilledAtLocation = locationId
    ? eligibleTechnicians(technicians, locationId, testIds).length
    : 0;
  const nextOpen = (from: ISODate, dir: 1 | -1) => {
    let d = from;
    for (let i = 0; i < 90; i++) {
      d = addDays(d, dir);
      if (dir === -1 && d < minDate) return null;
      if (dayOpen(d)) return d;
    }
    return null;
  };
  // Until the user picks, the first open date is preselected.
  const date: ISODate | "" =
    datePick ||
    (step >= 2 && locationId && testIds.length
      ? ((dayOpen(minDate) ? minDate : nextOpen(minDate, 1)) ?? "")
      : "");

  const slots = date ? availability(date) : [];
  const chosenSlot = slots.find((s) => s.w.id === windowId);
  const techId =
    faxMode && chosenSlot
      ? chosenSlot.techs.some((t) => t.id === techPick)
        ? techPick
        : (chosenSlot.techs[0]?.id ?? "")
      : techPick;

  /* ------- validation ------- */
  const docsByKind = (k: DocumentKind) => docs.filter((d) => d.kind === k);
  const selfPay = patient && !patient.insurance;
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
      if (!locationId) e.push("Select a location.");
      if (!date || !windowId) e.push("Select a date and time.");
      if (date && windowId && (!chosenSlot || chosenSlot.cap === 0))
        e.push("That time is no longer available. Pick another.");
      if (faxMode && !techId) e.push("Assign a technician.");
    }
    if (s === 3 && !faxMode) {
      for (const u of UPLOADS)
        if (
          u.required &&
          !(u.kind === "insurance_card" && selfPay) &&
          !docsByKind(u.kind).length
        )
          e.push(`Upload the ${DOC_LABEL[u.kind].toLowerCase()}.`);
    }
    return e;
  };
  const errs = stepErrors(step);

  const buildOrder = (): Order => ({
    id: orderId,
    // Sample data only: the sample order id doubles as its number.
    orderNumber: orderId,
    source: intake ? intake.channel : "portal",
    status: "draft",
    practiceId,
    practiceLocationId: practiceLoc?.id ?? "",
    referringProviderId: providerId,
    patientId,
    createdBy: def.persona.name,
    createdAt: existing?.createdAt ?? demoNowStamp(),
    diagoneLocationId: locationId,
    tests: testIds.map(
      (testId) =>
        existing?.tests.find((t) => t.testId === testId) ?? {
          id: uid("ot"),
          testId,
          test: orderTestInfo(testId),
          status: "pending",
          notes: "",
          insurance: {
            priorAuthRequired: false,
            priorAuthNote: "Not required",
            result: "checking",
            amountOwed: 0,
          },
          resultFiles: [],
        },
    ),
    diagnosisCodes: codes,
    clinicalNote: note,
    technicianNote: "",
    appointment:
      date && windowId
        ? {
            id: existing?.appointment?.id ?? uid("ap"),
            date,
            windowId,
            status: "requested",
          }
        : undefined,
    insurancePaymentType: selfPay ? "self_pay" : "insurance",
    patientCallConfirmed: false,
    documents:
      faxMode && intake && !docs.some((d) => d.kind === "referral")
        ? [
            {
              id: uid("doc"),
              kind: "referral",
              fileName: `${intake.channel === "fax" ? "Fax" : "Email"}_referral_${intake.id}.pdf`,
              sizeKb: intake.pages * 90,
              uploadedAt: intake.receivedAt,
              uploadedBy: "Fax intake",
            },
            ...docs,
          ]
        : docs,
    intakeItemId: intake?.id,
  });

  const goNext = () => {
    setTried(true);
    if (errs.length) return;
    setTried(false);
    if (step < 4) setStep(step + 1);
    else submit();
  };
  const submit = () => {
    for (let s = 0; s < 4; s++)
      if (stepErrors(s).length) {
        setStep(s);
        setTried(true);
        return toast.error("Some details are missing", {
          description: stepErrors(s)[0],
        });
      }
    const order = buildOrder();
    if (faxMode && intake) {
      data.convertIntake(intake.id, order, {
        date: date as ISODate,
        windowId,
        technicianId: techId,
      });
      toast.success("Order placed from referral", {
        description: `${order.orderNumber} booked and confirmed for ${fmtUS(date as ISODate)}.`,
      });
    } else {
      data.submitPortalOrder(order);
      toast.success("Order submitted", {
        description: `${order.orderNumber}: the slot is held while Diagone verifies insurance.`,
      });
    }
    navigateTo(`order-${order.id}`);
  };
  const saveDraft = () => {
    if (!patientId)
      return toast.error("Select a patient before saving a draft");
    data.saveDraft(buildOrder());
    toast.success("Saved as draft", {
      description: `${orderId} is in your orders list.`,
    });
    navigateTo("orders");
  };

  const exit = () => navigateTo(faxMode ? "fax" : "orders");

  /* ------- layout ------- */
  const header = (
    <header className="sticky top-0 z-20 border-b border-hairline bg-surface">
      <div className="flex h-14 items-center gap-3 px-4">
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Close"
          onClick={() => setCancelOpen(true)}
        >
          <X />
        </Button>
        <div className="mx-auto min-w-0 text-center">
          <p className="truncate text-[14px] font-semibold">
            Create patient order
            {patient ? `: ${patient.firstName} ${patient.lastName}` : ""}
          </p>
          <p className="text-[11.5px] text-subtle">
            Step {step + 1}: {STEPS[step]}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            onClick={() =>
              step === 0 ? setCancelOpen(true) : setStep(step - 1)
            }
          >
            {step === 0 ? "Cancel" : "Back"}
          </Button>
          {faxMode ? (
            <Button
              variant="outline"
              className="hidden sm:inline-flex"
              onClick={() => setMissingOpen(true)}
            >
              Missing info
            </Button>
          ) : (
            <Button
              variant="outline"
              className="hidden sm:inline-flex"
              onClick={saveDraft}
            >
              Save as Draft
            </Button>
          )}
          <Button onClick={goNext}>
            {step === 3 ? "Review order" : step === 4 ? "Save order" : "Next"}
          </Button>
        </div>
      </div>
      <div className="h-1 bg-hairline">
        <div
          className="h-1 bg-primary transition-all"
          style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
        />
      </div>
    </header>
  );

  const body = (
    <div
      className={cn(
        "mx-auto w-full space-y-5 p-4 md:p-6",
        faxMode ? "max-w-3xl" : "max-w-5xl",
      )}
    >
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
          Step {step + 1}
        </p>
        <h1 className="text-xl font-semibold">{STEPS[step]}</h1>
        <p className="text-[12.5px] text-subtle">
          {
            [
              "Search the practice's patients or add a new one, then check their details.",
              "Who requested the order, which tests, and why.",
              faxMode
                ? "Pick the date, time and technician. Fax and email referrals are booked directly."
                : "Nearest Diagone location in the practice's state first. The slot is held until insurance is verified.",
              faxMode
                ? "The referral is attached automatically. Add anything else that came with it."
                : "Demographics and insurance card are required. Hearing test and office notes help the technician.",
              "Check everything before submitting.",
            ][step]
          }
        </p>
      </div>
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
          intake={intake}
        />
      )}
      {step === 1 && practice && (
        <StepOrder
          practiceId={practiceId}
          providerId={providerId}
          setProviderId={setProviderId}
          testIds={testIds}
          setTestIds={setTestIds}
          codes={codes}
          setCodes={setCodes}
        />
      )}
      {step === 2 && (
        <StepAppointment
          suggestions={suggestions}
          locationId={locationId}
          setLocationId={(v) => {
            setLocationId(v);
            setDate("");
            setWindowId("");
          }}
          date={date}
          setDate={(d) => {
            setDate(d);
            setWindowId("");
          }}
          windowId={windowId}
          setWindowId={setWindowId}
          slots={slots}
          dayOpen={dayOpen}
          minDate={minDate}
          nextOpen={nextOpen}
          skilled={skilledAtLocation}
          faxMode={faxMode}
          techId={techId}
          setTechId={setTechId}
        />
      )}
      {step === 3 && (
        <StepUploads
          docs={docs}
          setDocs={setDocs}
          faxMode={faxMode}
          selfPay={!!selfPay}
        />
      )}
      {step === 4 && patient && (
        <StepReview
          order={buildOrder()}
          patient={patient}
          note={note}
          setNote={setNote}
          techName={technicians.find((t) => t.id === techId)?.name}
          onEdit={setStep}
        />
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      {header}
      {faxMode && intake ? (
        <div className="grid lg:h-[calc(100vh-60px)] lg:grid-cols-2">
          <div className="lg:overflow-y-auto">{body}</div>
          <FaxViewer intake={intake} />
        </div>
      ) : (
        body
      )}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent
          title="Leave this order?"
          description={
            faxMode
              ? "The referral stays in the fax inbox."
              : "Unsaved changes will be lost. Save as draft to keep them."
          }
          footer={
            <>
              <Button variant="outline" onClick={() => setCancelOpen(false)}>
                Keep editing
              </Button>
              {!faxMode && patientId && (
                <Button variant="outline-primary" onClick={saveDraft}>
                  Save as Draft
                </Button>
              )}
              <Button variant="destructive" onClick={exit}>
                Discard
              </Button>
            </>
          }
        >
          <p className="text-[12.5px] text-muted">
            Nothing has been sent to Diagone yet.
          </p>
        </DialogContent>
      </Dialog>
      {faxMode && intake && (
        <MissingInfoDialog
          open={missingOpen}
          onOpenChange={setMissingOpen}
          onConfirm={(text) => {
            if (!patientId || !practiceId)
              return toast.error("Select the practice and patient first");
            const order = buildOrder();
            data.convertIntake(intake.id, order, null, text);
            toast.success("Held for missing information", {
              description: `${order.orderNumber}: the practice was asked for the missing details.`,
            });
            navigateTo(`order-${order.id}`);
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function StepPatient({
  practiceId,
  setPracticeId,
  lockPractice,
  patientId,
  setPatientId,
  intake,
}: {
  practiceId: string;
  setPracticeId: (v: string) => void;
  lockPractice: boolean;
  patientId: string;
  setPatientId: (v: string) => void;
  intake?: IntakeItem;
}) {
  const data = useData();
  const practice = data.practices.find((p) => p.id === practiceId);
  const [q, setQ] = React.useState(
    intake?.extracted.patientName.split(" ").slice(-1)[0] ?? "",
  );
  const [adding, setAdding] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const [draft, setDraft] = React.useState<PatientDraft>(() => {
    const b = blankPatient(practiceId, practice?.locations[0]?.address.city);
    if (intake) {
      const [first, ...rest] = intake.extracted.patientName.split(" ");
      return {
        ...b,
        firstName: first,
        lastName: rest.join(" "),
        dob: intake.extracted.dob,
      };
    }
    return b;
  });
  const patients = data.patients.filter(
    (p) =>
      p.practiceId === practiceId &&
      (!q ||
        `${p.firstName} ${p.lastName}`.toLowerCase().includes(q.toLowerCase())),
  );
  const selected = data.patients.find((p) => p.id === patientId);

  if (adding) {
    return (
      <section className="rounded-card border border-line-soft bg-surface shadow-card p-5">
        <button
          type="button"
          onClick={() => setAdding(false)}
          className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" /> Back to search
        </button>
        <h2 className="mb-3 text-[15px] font-semibold">Patient information</h2>
        <PatientForm
          value={{ ...draft, practiceId }}
          onChange={setDraft}
          showErrors={tried}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAdding(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              setTried(true);
              if (Object.values(patientErrors(draft)).some(Boolean)) return;
              const dup = data.patients.find(
                (p) =>
                  p.practiceId === practiceId &&
                  p.firstName.toLowerCase() === draft.firstName.toLowerCase() &&
                  p.lastName.toLowerCase() === draft.lastName.toLowerCase() &&
                  p.dob === draft.dob,
              );
              if (dup) {
                setPatientId(dup.id);
                setAdding(false);
                return toast.info("Patient already exists", {
                  description:
                    "We selected the existing record instead of creating a duplicate.",
                });
              }
              const p = data.addPatient({ ...draft, practiceId });
              setPatientId(p.id);
              setAdding(false);
              toast.success("Patient added", {
                description: `${p.firstName} ${p.lastName}`,
              });
            }}
          >
            Save patient
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        {!lockPractice && (
          <Field label="Practice">
            <Select
              value={practiceId}
              onValueChange={(v) => {
                setPracticeId(v);
                setPatientId("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select practice" />
              </SelectTrigger>
              <SelectContent>
                {data.practices
                  .filter((p) => p.status === "active")
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search patient by name"
              className="pl-8"
              disabled={!practiceId}
            />
          </div>
          <Button
            variant="outline-primary"
            disabled={!practiceId}
            onClick={() => setAdding(true)}
          >
            <Plus /> Add new patient
          </Button>
        </div>
        {practiceId ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {patients.map((p) => {
              const active = p.id === patientId;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setPatientId(p.id)}
                    className={cn(
                      "relative w-full rounded-md border bg-surface p-3 text-left transition hover:border-primary",
                      active
                        ? "border-primary ring-1 ring-primary"
                        : "border-hairline",
                    )}
                    aria-pressed={active}
                  >
                    {active && (
                      <span className="absolute right-2 top-2 grid size-4 place-items-center rounded-full bg-primary text-white">
                        <Check className="size-3" />
                      </span>
                    )}
                    <p className="text-[13px] font-semibold">
                      {p.firstName} {p.lastName}
                    </p>
                    <p className="mt-1 flex items-center gap-3 text-[12px] text-subtle">
                      <span className="flex items-center gap-1">
                        <Calendar className="size-3" /> {fmtUS(p.dob)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Phone className="size-3" /> •••-{p.phone.slice(-4)}
                      </span>
                    </p>
                  </button>
                </li>
              );
            })}
            {patients.length === 0 && (
              <li className="col-span-full rounded-md border border-dashed border-hairline bg-surface p-6 text-center text-[12.5px] text-subtle">
                No patient matches “{q}”. Use Add new patient.
              </li>
            )}
          </ul>
        ) : (
          <p className="text-[12.5px] text-subtle">
            Select a practice to search its patients.
          </p>
        )}
      </div>
      <aside>
        {selected ? (
          <section className="rounded-card border border-line-soft bg-surface shadow-card p-4">
            <p className="mb-3 rounded bg-amber-50 px-2 py-1.5 text-[12px] text-amber-800">
              Please verify the patient&apos;s information before proceeding
            </p>
            <dl className="space-y-2 text-[12.5px]">
              {(
                [
                  ["First name", selected.firstName],
                  ["Last name", selected.lastName],
                  ["DOB", fmtUS(selected.dob)],
                  [
                    "Gender",
                    selected.sex === "F"
                      ? "Female"
                      : selected.sex === "M"
                        ? "Male"
                        : "Not stated",
                  ],
                  ["Phone", selected.phone],
                  ["Email", selected.email || "—"],
                  [
                    "Insurance",
                    selected.insurance
                      ? `${selected.insurance.payer}`
                      : "Self-pay",
                  ],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex gap-3">
                  <dt className="w-20 shrink-0 font-medium">{k}</dt>
                  <dd className="num min-w-0 break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : (
          <div className="rounded-md border border-dashed border-hairline p-6 text-center text-[12.5px] text-subtle">
            Select a patient to check their details here.
          </div>
        )}
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function StepOrder({
  practiceId,
  providerId,
  setProviderId,
  testIds,
  setTestIds,
  codes,
  setCodes,
}: {
  practiceId: string;
  providerId: string;
  setProviderId: (v: string) => void;
  testIds: string[];
  setTestIds: (v: string[]) => void;
  codes: Icd10Code[];
  setCodes: (v: Icd10Code[]) => void;
}) {
  const data = useData();
  const practice = data.practices.find((p) => p.id === practiceId)!;
  const providers = data.providers.filter((p) => p.practiceId === practiceId);
  const panel = practice.customPanel.filter(
    (c) => c.inPanel || testIds.includes(c.testId),
  );
  const [q, setQ] = React.useState("");
  const [newOpen, setNewOpen] = React.useState(false);
  const library = [...icd10Library, ...data.customIcd];
  const hits =
    q.trim().length >= 1
      ? library
          .filter(
            (c) =>
              `${c.code} ${c.description}`
                .toLowerCase()
                .includes(q.toLowerCase()) &&
              !codes.some((x) => x.code === c.code),
          )
          .slice(0, 8)
      : [];
  const allChecked = panel.every((c) => testIds.includes(c.testId));
  return (
    <div className="space-y-5">
      <section className="rounded-card border border-line-soft bg-surface shadow-card p-5">
        <Field label="Requested by">
          <Select value={providerId} onValueChange={setProviderId}>
            <SelectTrigger className="h-10 max-w-md">
              <SelectValue placeholder="Select provider" />
            </SelectTrigger>
            <SelectContent>
              {providers.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <span className="inline-flex items-center gap-2">
                    <span className="grid size-5 place-items-center rounded-full bg-primary-soft text-[9px] font-semibold text-primary-text">
                      {initials(p.name.replace("Dr. ", ""))}
                    </span>
                    {p.name} <span className="text-subtle">· NPI {p.npi}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </section>
      <section className="rounded-card border border-line-soft bg-surface shadow-card">
        <div className="flex items-center justify-between px-5 py-4">
          <h2 className="text-[15px] font-semibold">Custom panel</h2>
          <span className="text-[12px] text-subtle">
            {testIds.length} selected
          </span>
        </div>
        <Table>
          <THead>
            <TR>
              <TH className="w-10">
                <input
                  type="checkbox"
                  aria-label="Select all tests"
                  checked={allChecked}
                  onChange={(e) =>
                    setTestIds(
                      e.target.checked ? panel.map((c) => c.testId) : [],
                    )
                  }
                  className="size-3.5 accent-primary"
                />
              </TH>
              <TH className="w-24">CPT</TH>
              <TH>Description</TH>
            </TR>
          </THead>
          <TBody>
            {panel.map((c) => {
              const t = testCatalog.find((x) => x.id === c.testId)!;
              const on = testIds.includes(c.testId);
              return (
                <TR
                  key={c.testId}
                  className="cursor-pointer hover:bg-surface-2"
                  onClick={() =>
                    setTestIds(
                      on
                        ? testIds.filter((x) => x !== c.testId)
                        : [...testIds, c.testId],
                    )
                  }
                >
                  <TD>
                    <input
                      type="checkbox"
                      readOnly
                      checked={on}
                      aria-label={t.name}
                      className="pointer-events-none size-3.5 accent-primary"
                    />
                  </TD>
                  <TD className="num font-medium">{t.cpt}</TD>
                  <TD>{t.name}</TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </section>
      <section className="rounded-card border border-line-soft bg-surface shadow-card p-5">
        <h2 className="mb-3 text-[15px] font-semibold">Diagnostic code</h2>
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ICD-10 code or description"
            className="pl-8"
            aria-label="Search diagnostic code"
          />
          {q.trim() && (
            <div className="absolute inset-x-0 top-9 z-10 overflow-hidden rounded-md border border-hairline bg-surface shadow-lg">
              {hits.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setCodes([...codes, c]);
                    setQ("");
                  }}
                  className="flex w-full gap-3 px-3 py-2 text-left text-[12.5px] hover:bg-surface-2"
                >
                  <span className="num w-16 shrink-0 font-semibold">
                    {c.code}
                  </span>
                  <span>{c.description}</span>
                </button>
              ))}
              {hits.length === 0 && (
                <div className="space-y-2 px-3 py-3 text-[12.5px]">
                  <p className="text-muted">
                    The specified code is absent from the system database.
                    Kindly furnish the requisite details for an update.
                  </p>
                  <Button
                    size="sm"
                    variant="outline-primary"
                    onClick={() => setNewOpen(true)}
                  >
                    <Plus className="!size-3" /> Add new
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
        {codes.length > 0 && (
          <div className="mt-3 max-w-xl overflow-hidden rounded-md border border-hairline">
            <Table>
              <THead>
                <TR>
                  <TH className="w-24">ICD</TH>
                  <TH>Description</TH>
                  <TH className="w-10" />
                </TR>
              </THead>
              <TBody>
                {codes.map((c) => (
                  <TR key={c.code}>
                    <TD className="num font-medium">{c.code}</TD>
                    <TD>{c.description}</TD>
                    <TD>
                      <button
                        type="button"
                        aria-label={`Remove ${c.code}`}
                        onClick={() =>
                          setCodes(codes.filter((x) => x.code !== c.code))
                        }
                        className="text-subtle hover:text-accent"
                      >
                        <X className="size-3.5" />
                      </button>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        )}
      </section>
      <NewCodeDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        initial={q.trim().toUpperCase()}
        onAdd={(c) => {
          data.addIcdCode(c.code, c.description);
          setCodes([...codes, c]);
          setQ("");
          toast.success("Code added", {
            description: `${c.code} ${c.description}`,
          });
        }}
      />
    </div>
  );
}

function NewCodeDialog(props: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: string;
  onAdd: (c: Icd10Code) => void;
}) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <NewCodeForm {...props} />}
    </Dialog>
  );
}

function NewCodeForm({
  onOpenChange,
  initial,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: string;
  onAdd: (c: Icd10Code) => void;
}) {
  const [code, setCode] = React.useState(
    /^[A-Z]\d/.test(initial) ? initial : "",
  );
  const [desc, setDesc] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const errors = {
    code: !/^[A-Z]\d{2}(\.\w{1,4})?$/.test(code)
      ? "Use ICD-10 format, e.g. H81.399."
      : null,
    desc: !desc.trim() ? "Description is required." : null,
  };
  return (
    <DialogContent
      title="New code"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              setTried(true);
              if (errors.code || errors.desc) return;
              onAdd({ code, description: desc.trim() });
              onOpenChange(false);
            }}
          >
            Add code
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="ICD-10 code" error={tried ? errors.code : null}>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="num"
            invalid={tried && !!errors.code}
          />
        </Field>
        <Field label="Description" error={tried ? errors.desc : null}>
          <Input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            invalid={tried && !!errors.desc}
          />
        </Field>
      </div>
    </DialogContent>
  );
}

/* ------------------------------------------------------------------------ */

function StepAppointment(props: {
  suggestions: {
    location: (typeof diagoneLocations)[number];
    miles: number;
    sameState: boolean;
  }[];
  locationId: string;
  setLocationId: (v: string) => void;
  date: ISODate | "";
  setDate: (d: ISODate) => void;
  windowId: string;
  setWindowId: (v: string) => void;
  slots: {
    w: (typeof TIME_WINDOWS)[number];
    cap: number;
    techs: { id: string; name: string }[];
  }[];
  dayOpen: (d: ISODate) => boolean;
  minDate: ISODate;
  nextOpen: (from: ISODate, dir: 1 | -1) => ISODate | null;
  skilled: number;
  faxMode: boolean;
  techId: string;
  setTechId: (v: string) => void;
}) {
  const {
    suggestions,
    locationId,
    setLocationId,
    date,
    setDate,
    windowId,
    setWindowId,
    slots,
    dayOpen,
    minDate,
    nextOpen,
    skilled,
    faxMode,
    techId,
    setTechId,
  } = props;
  const [month, setMonth] = React.useState((date || minDate).slice(0, 7));
  const pick = (d: ISODate) => {
    setDate(d);
    setMonth(d.slice(0, 7));
  };
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1;
  const first = `${month}-01`;
  const startDow = new Date(`${first}T12:00:00`).getDay();
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: (ISODate | null)[] = [
    ...Array(startDow).fill(null),
    ...Array.from(
      { length: daysInMonth },
      (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
  const shiftMonth = (n: number) =>
    setMonth(new Date(Date.UTC(y, m + n, 1)).toISOString().slice(0, 7));
  const loc = diagoneLocations.find((l) => l.id === locationId);
  const prev = date ? nextOpen(date, -1) : null;
  const next = date ? nextOpen(date, 1) : nextOpen(minDate, 1);

  return (
    <div className="space-y-5">
      <section className="rounded-card border border-line-soft bg-surface shadow-card p-5">
        <Field
          label="Location"
          hint={
            loc
              ? `${loc.address.line1}, ${loc.address.city}, ${loc.address.state}`
              : undefined
          }
        >
          <Select value={locationId} onValueChange={setLocationId}>
            <SelectTrigger className="h-10 max-w-md">
              <span className="flex items-center gap-2 truncate">
                <MapPin className="size-4 shrink-0 text-primary" />
                <SelectValue placeholder="Select location" />
              </span>
            </SelectTrigger>
            <SelectContent>
              {suggestions.map((s, i) => (
                <SelectItem key={s.location.id} value={s.location.id}>
                  {s.location.name} · {Math.round(s.miles)} mi
                  {i === 0 ? " · Nearest" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {locationId && skilled === 0 && (
          <div className="mt-3">
            <Banner
              tone="warning"
              title="No technician here performs every selected test"
            >
              Pick another location, or split the tests into two orders.
            </Banner>
          </div>
        )}
      </section>
      <section className="rounded-card border border-line-soft bg-surface shadow-card p-5">
        <h2 className="mb-4 text-[15px] font-semibold">
          Select date &amp; time
        </h2>
        <div className="grid gap-6 md:grid-cols-[300px_1fr]">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                disabled={month <= DEMO_TODAY.slice(0, 7)}
              >
                <ChevronLeft />
              </Button>
              <span className="text-[13px] font-semibold">
                {MONTH_NAMES[m]} {y}
              </span>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight />
              </Button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-subtle">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <span key={d} className="py-1">
                  {d}
                </span>
              ))}
              {cells.map((d, i) => {
                if (!d) return <span key={`e${i}`} />;
                const avail = dayOpen(d);
                const sel = d === date;
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={!avail}
                    onClick={() => pick(d)}
                    className={cn(
                      "num grid h-8 place-items-center rounded-full text-[12px] transition",
                      sel
                        ? "bg-deep font-semibold text-white"
                        : avail
                          ? "bg-primary-soft font-medium text-primary hover:bg-sky-100"
                          : "text-slate-300",
                      d === DEMO_TODAY && !sel && "ring-1 ring-slate-300",
                    )}
                    aria-label={`${d}${avail ? ", available" : ", unavailable"}`}
                    aria-pressed={sel}
                  >
                    {Number(d.slice(8))}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            {date ? (
              <>
                <p className="mb-3 text-[13px] font-semibold">
                  {new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {slots.map(({ w, cap }) => (
                    <button
                      key={w.id}
                      type="button"
                      disabled={cap === 0}
                      onClick={() => setWindowId(w.id)}
                      className={cn(
                        "num flex items-center justify-between rounded-md border px-3 py-2 text-[12.5px] transition",
                        windowId === w.id
                          ? "border-primary bg-primary-soft font-semibold text-primary ring-1 ring-primary"
                          : "border-hairline hover:border-primary",
                        cap === 0 &&
                          "cursor-not-allowed text-subtle line-through",
                      )}
                      aria-pressed={windowId === w.id}
                    >
                      {fmtTime(w.start)} – {fmtTime(w.end)}
                      <span className="text-[11px] font-normal text-subtle no-underline">
                        {cap === 0 ? "Full" : `${cap} open`}
                      </span>
                    </button>
                  ))}
                  {slots.length === 0 && (
                    <p className="text-[12.5px] text-subtle">
                      No slots published for this day.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <p className="text-[12.5px] text-subtle">
                No availability in the next 90 days for these tests at this
                location.
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!prev}
                onClick={() => prev && pick(prev)}
              >
                <ChevronLeft className="!size-3.5" /> Previous available date
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!next}
                onClick={() => next && pick(next)}
              >
                Next available date <ChevronRight className="!size-3.5" />
              </Button>
            </div>
            {faxMode && windowId && (
              <div className="mt-4 max-w-sm">
                <Field
                  label="Assign technician"
                  hint="Only technicians skilled in every selected test and free at this time are listed."
                >
                  <Select value={techId} onValueChange={setTechId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select technician" />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        slots.find((s) => s.w.id === windowId)?.techs ?? []
                      ).map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function StepUploads({
  docs,
  setDocs,
  faxMode,
  selfPay,
}: {
  docs: OrderDocument[];
  setDocs: React.Dispatch<React.SetStateAction<OrderDocument[]>>;
  faxMode: boolean;
  selfPay: boolean;
}) {
  const { def } = useAuth();
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {UPLOADS.map((u) => {
        const list = docs.filter((d) => d.kind === u.kind);
        const optional =
          !u.required || faxMode || (u.kind === "insurance_card" && selfPay);
        return (
          <section
            key={u.kind}
            className="rounded-card border border-line-soft bg-surface shadow-card p-4"
          >
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="text-[13.5px] font-semibold">
                {DOC_LABEL[u.kind]}
              </h3>
              {optional && (
                <span className="text-[11px] text-subtle">
                  {u.kind === "insurance_card" && selfPay
                    ? "Optional (self-pay)"
                    : "Optional"}
                </span>
              )}
            </div>
            <FileDrop
              compact
              sampleName={`${DOC_LABEL[u.kind].replace(/\s/g, "_")}.pdf`}
              onFile={(f) =>
                setDocs((prev) => [
                  ...prev,
                  {
                    id: uid("doc"),
                    kind: u.kind,
                    fileName: f.name,
                    sizeKb: f.sizeKb,
                    uploadedAt: demoNowStamp(),
                    uploadedBy: def.persona.name,
                  },
                ])
              }
            />
            <FileList
              files={list.map((d) => ({ id: d.id, name: d.fileName }))}
              onRemove={(id) =>
                setDocs((prev) => prev.filter((d) => d.id !== id))
              }
            />
          </section>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function ReviewCard({
  title,
  step,
  onEdit,
  children,
}: {
  title: string;
  step: number;
  onEdit: (s: number) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border border-line-soft bg-surface shadow-card">
      <div className="flex items-center justify-between px-5 pt-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <Button
          size="sm"
          variant="outline-primary"
          onClick={() => onEdit(step)}
        >
          <Pencil className="!size-3" /> Edit
        </Button>
      </div>
      <div className="px-5 pb-5 pt-3 text-[12.5px]">{children}</div>
    </section>
  );
}

function StepReview({
  order,
  patient,
  note,
  setNote,
  techName,
  onEdit,
}: {
  order: Order;
  patient: Patient;
  note: string;
  setNote: (v: string) => void;
  techName?: string;
  onEdit: (s: number) => void;
}) {
  const data = useData();
  const provider = data.providers.find(
    (p) => p.id === order.referringProviderId,
  );
  const loc = diagoneLocations.find((l) => l.id === order.diagoneLocationId);
  const w = windowById(order.appointment?.windowId);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <ReviewCard onEdit={onEdit} title="Patient info" step={0}>
          <dl className="space-y-2">
            {(
              [
                ["Full name", `${patient.firstName} ${patient.lastName}`],
                ["DOB", fmtUS(patient.dob)],
                [
                  "Gender",
                  patient.sex === "F"
                    ? "Female"
                    : patient.sex === "M"
                      ? "Male"
                      : "Not stated",
                ],
                ["Phone", patient.phone],
                ["Email", patient.email || "—"],
                ["Insurance", patient.insurance?.payer ?? "Self-pay"],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="flex gap-3">
                <dt className="w-24 shrink-0 font-medium">{k}</dt>
                <dd className="num">{v}</dd>
              </div>
            ))}
          </dl>
        </ReviewCard>
        <ReviewCard onEdit={onEdit} title="Appointment info" step={2}>
          <div className="space-y-2">
            <p className="flex items-center gap-2">
              <MapPin className="size-4 text-primary" /> {loc?.name}
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="size-4 text-primary" />{" "}
              {order.appointment
                ? new Date(
                    `${order.appointment.date}T12:00:00`,
                  ).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })
                : "—"}
            </p>
            <p className="num flex items-center gap-2">
              <span className="w-4 text-center text-primary">◷</span>{" "}
              {w ? `${fmtTime(w.start)} – ${fmtTime(w.end)}` : "—"}
            </p>
            {techName && <p className="text-muted">Technician: {techName}</p>}
          </div>
        </ReviewCard>
      </div>
      <ReviewCard onEdit={onEdit} title="Order info" step={1}>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 font-medium">Requested by</p>
              <p className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-full bg-primary-soft text-[10px] font-semibold text-primary-text">
                  {initials((provider?.name ?? "").replace("Dr. ", ""))}
                </span>
                {provider?.name}
              </p>
            </div>
            <div>
              <p className="mb-1.5 font-medium">Custom panel</p>
              <ul className="space-y-1">
                {order.tests.map((t) => {
                  const tt = testCatalog.find((x) => x.id === t.testId)!;
                  return (
                    <li key={t.id} className="flex gap-3">
                      <span className="num w-12 text-subtle">{tt.cpt}</span>
                      {tt.name}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 font-medium">Diagnostic codes</p>
              <ul className="space-y-1">
                {order.diagnosisCodes.map((c) => (
                  <li key={c.code} className="flex gap-3">
                    <span className="num w-16 font-medium">{c.code}</span>
                    {c.description}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1.5 font-medium">Uploaded documents</p>
              {order.documents.length === 0 ? (
                <p className="text-subtle">None</p>
              ) : (
                <ul className="space-y-1">
                  {order.documents.map((d) => (
                    <li key={d.id}>
                      <span className="text-subtle">{DOC_LABEL[d.kind]}:</span>{" "}
                      <span className="text-primary">{d.fileName}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </ReviewCard>
      <section className="rounded-card border border-line-soft bg-surface shadow-card p-5">
        <h2 className="mb-3 text-[15px] font-semibold">Order note</h2>
        <NoteEditor
          value={note}
          onChange={setNote}
          placeholder="Anything the Diagone team or technician should know"
        />
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function MissingInfoDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: (text: string) => void;
}) {
  const [items, setItems] = React.useState<string[]>(["Insurance card"]);
  const [extra, setExtra] = React.useState("");
  const opts = [
    "Insurance card",
    "ICD-10 diagnosis code",
    "Signed referral",
    "Patient phone number",
    "Ordering provider NPI",
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Hold for missing information"
        description="The order is created as Pending and the practice is asked for what's missing."
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={!items.length && !extra.trim()}
              onClick={() =>
                onConfirm(
                  `${[...items, extra.trim()].filter(Boolean).join(", ")} missing. Requested from the practice on ${fmtUS(DEMO_TODAY)}.`,
                )
              }
            >
              Hold and notify practice
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {opts.map((o) => (
            <label key={o} className="flex items-center gap-2 text-[12.5px]">
              <input
                type="checkbox"
                checked={items.includes(o)}
                onChange={(e) =>
                  setItems(
                    e.target.checked
                      ? [...items, o]
                      : items.filter((x) => x !== o),
                  )
                }
                className="size-3.5 accent-primary"
              />
              {o}
            </label>
          ))}
          <Field label="Other" optional>
            <Input value={extra} onChange={(e) => setExtra(e.target.value)} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------ */

/** Right-hand PDF viewer for the incoming fax. */
export function FaxViewer({ intake }: { intake: IntakeItem }) {
  const [page, setPage] = React.useState(1);
  const [zoom, setZoom] = React.useState(81);
  const tests = intake.extracted.tests.map((id) =>
    testCatalog.find((t) => t.id === id)!,
  );
  return (
    <aside className="flex min-h-[70vh] flex-col bg-[#525659] lg:min-h-0">
      <div className="flex items-center gap-3 bg-[#323639] px-4 py-2 text-[12px] text-white">
        <span className="truncate font-medium">
          {intake.channel === "fax" ? "Fax" : "Email"}_{intake.id}.pdf
        </span>
        <span className="num mx-auto flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            className="disabled:opacity-40"
          >
            <ChevronLeft className="size-4" />
          </button>
          {page} / {intake.pages}
          <button
            type="button"
            aria-label="Next page"
            disabled={page === intake.pages}
            onClick={() => setPage(page + 1)}
            className="disabled:opacity-40"
          >
            <ChevronRight className="size-4" />
          </button>
          <span className="mx-2 h-4 w-px bg-white/30" />
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom(Math.max(50, zoom - 10))}
          >
            <Minus className="size-3.5" />
          </button>
          {zoom}%
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom(Math.min(150, zoom + 10))}
          >
            <Plus className="size-3.5" />
          </button>
        </span>
        <button
          type="button"
          aria-label="Download"
          onClick={() => toast.success("Downloaded")}
        >
          <Download className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Print"
          onClick={() => toast.info("Sent to printer (demo)")}
        >
          <Printer className="size-4" />
        </button>
      </div>
      <div className="flex-1 overflow-auto p-6">
        <div
          className="theme-light mx-auto origin-top bg-white p-8 font-serif text-[13px] text-slate-800 shadow-2xl"
          style={{ width: 560, transform: `scale(${zoom / 100})` }}
        >
          {page === 1 ? (
            <>
              <p className="text-center text-lg font-bold uppercase tracking-wide">
                Referral for diagnostic testing
              </p>
              <p className="mt-1 text-center text-[11px]">
                From: {intake.from} · Received{" "}
                {intake.receivedAt.replace("T", " ").slice(0, 16)}
              </p>
              <hr className="my-4 border-slate-400" />
              <table className="w-full text-[12.5px]">
                <tbody>
                  {[
                    ["Patient name", intake.extracted.patientName],
                    ["Date of birth", fmtUS(intake.extracted.dob)],
                    ["Referring provider", intake.extracted.referringProvider],
                    ["Diagnosis", intake.extracted.diagnosis],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td className="w-40 py-1.5 font-bold">{k}:</td>
                      <td className="border-b border-dotted border-slate-400 py-1.5">
                        {v}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-5 font-bold">Tests requested:</p>
              <ul className="mt-1 space-y-1">
                {testCatalog.map((t) => (
                  <li key={t.id}>
                    [{tests.some((x) => x.id === t.id) ? "X" : " "}] {t.cpt}{" "}
                    {t.name}
                  </li>
                ))}
              </ul>
              <p className="mt-6">
                Signature:{" "}
                <span className="italic">
                  {intake.extracted.referringProvider}
                </span>
              </p>
            </>
          ) : (
            <div className="space-y-2">
              <p className="font-bold">
                {[
                  "",
                  "Insurance card (front and back)",
                  "Office visit notes",
                  "Audiogram",
                  "Medication list",
                ][Math.min(page - 1, 4)] || "Attachment"}
              </p>
              {Array.from({ length: 18 }, (_, i) => (
                <div
                  key={i}
                  className="h-2 rounded bg-slate-200"
                  style={{ width: `${50 + ((i * 41 + page * 7) % 48)}%` }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
