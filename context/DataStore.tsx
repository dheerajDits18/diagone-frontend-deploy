"use client";

import * as React from "react";
import type {
  AppUser,
  AppointmentRecord,
  OrderNote,
  PanelEntry,
  Practice,
  PracticeContact,
  PracticeLocation,
  ReferringProvider,
  SlotConfig,
  AuditCategory,
  AuditEvent,
  DeliveryChannel,
  Declination,
  DiagnosisReport,
  IntakeItem,
  Invoice,
  InvoiceStatus,
  ISODate,
  Order,
  OrderDocument,
  OrderTestStatus,
  Patient,
  QuestionnaireResponse,
  ResultFile,
  Signature,
} from "@/types/domain";
import { createSeedState, testCatalog, type SeedState } from "@/mockData";
import { addBusinessDays, demoNowStamp, DEMO_TODAY } from "@/lib/dates";
import { computeHold, HOLD_RULES } from "@/lib/scheduling";
import { uid } from "@/lib/utils";
import { patientShortLabel } from "@/lib/selectors";
import { emptyReport } from "@/lib/report";
import type {
  Permission,
  PermissionDefinition,
  RoleDefinition,
  RoleKey,
} from "@/types/rbac";

const STORAGE_KEY = "diagone-demo-state-v2";

export interface Actor {
  name: string;
  roleLabel: string;
}

type State = SeedState;

export interface DataStore extends State {
  /* audit */
  log: (
    category: AuditCategory,
    action: string,
    detail: string,
    opts?: { entityId?: string; sensitive?: boolean },
  ) => void;
  setActor: (actor: Actor) => void;

  /* patients and orders */
  addPatient: (p: Omit<Patient, "id" | "mrn">) => Patient;
  saveDraft: (order: Order) => Order;
  submitPortalOrder: (order: Order) => Order;
  cancelOrder: (orderId: string, reason: string) => void;

  /* operations */
  setTestInsurance: (
    orderId: string,
    orderTestId: string,
    result: "covered" | "self_pay" | "denied" | "checking",
    amountOwed?: number,
  ) => void;
  setCallConfirmed: (orderId: string, value: boolean) => void;
  confirmBooking: (orderId: string, technicianId: string) => void;
  moveWindow: (orderId: string, date: ISODate, windowId: string) => void;
  switchToSelfPay: (orderId: string) => void;
  updateIntake: (id: string, patch: Partial<IntakeItem>) => void;
  convertIntake: (
    intakeId: string,
    order: Order,
    booking: { date: ISODate; windowId: string; technicianId: string } | null,
    missingInfo?: string,
  ) => Order;
  resendDelivery: (
    orderId: string,
    deliveryId: string,
    destination?: string,
  ) => void;
  generateInvoice: (
    practiceId: string,
    periodStart: ISODate,
    periodEnd: ISODate,
  ) => Invoice | null;
  setInvoiceStatus: (id: string, status: InvoiceStatus, note?: string) => void;

  /* technician */
  startSession: (orderId: string) => void;
  markNoShow: (orderId: string) => void;
  saveMedicalHistory: (
    orderId: string,
    response: QuestionnaireResponse,
  ) => void;
  setTestOutcome: (
    orderId: string,
    orderTestId: string,
    status: OrderTestStatus,
    notes: string,
    declination?: Declination,
  ) => void;
  addResultFile: (
    orderId: string,
    orderTestId: string,
    file: ResultFile,
  ) => void;
  removeResultFile: (
    orderId: string,
    orderTestId: string,
    fileId: string,
  ) => void;
  submitResults: (orderId: string, signatures: Signature[]) => void;

  /* doctor */
  saveDiagnosis: (orderId: string, report: DiagnosisReport) => void;
  finalizeReport: (
    orderId: string,
    report: DiagnosisReport,
    signature: Signature,
    onDelivery?: (channel: DeliveryChannel, ok: boolean) => void,
  ) => void;

  /* inbox */
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: string) => void;
  toggleTask: (id: string) => void;

  /* order extras */
  addOrderNote: (
    orderId: string,
    kind: OrderNote["kind"],
    text: string,
  ) => void;
  addOrderDocument: (orderId: string, doc: OrderDocument) => void;
  removeOrderDocument: (orderId: string, docId: string) => void;
  updatePatient: (id: string, patch: Partial<Patient>) => void;
  updateOrder: (
    orderId: string,
    patch: Partial<Order>,
    action?: string,
  ) => void;
  setInsuranceDetails: (
    orderId: string,
    details: {
      provider: string;
      paymentType: "insurance" | "self_pay";
      testCode: string;
      amountOwed: number;
      verifiedTestIds: string[];
    },
  ) => void;
  saveHistoryDraft: (
    orderId: string,
    response: QuestionnaireResponse,
    signatures: Signature[],
  ) => void;
  saveTestingSignatures: (orderId: string, signatures: Signature[]) => void;
  skipUndoneTests: (orderId: string) => void;

  /* practices */
  updatePractice: (id: string, patch: Partial<Practice>) => void;
  addPracticeLocation: (practiceId: string, loc: PracticeLocation) => void;
  upsertContact: (practiceId: string, contact: PracticeContact) => void;
  addProvider: (provider: ReferringProvider) => void;
  updatePanelEntry: (
    practiceId: string,
    testId: string,
    patch: Partial<PanelEntry>,
  ) => void;
  addBundle: (
    practiceId: string,
    whenCpts: string[],
    billAsCpt: string,
    name: string,
    price: number,
  ) => void;
  addPractice: (practice: Practice) => void;

  /* users and admin */
  upsertUser: (user: AppUser) => void;

  /* dynamic roles and permissions (Super Admin) */
  createRole: (role: RoleDefinition) => void;
  updateRole: (
    key: RoleKey,
    patch: Partial<Omit<RoleDefinition, "key" | "builtIn" | "isSuperAdmin">>,
  ) => void;
  deleteRole: (key: RoleKey) => void;
  createPermission: (
    perm: Omit<PermissionDefinition, "builtIn">,
    grantToRoles?: RoleKey[],
  ) => void;
  updatePermission: (
    key: Permission,
    patch: Partial<
      Pick<PermissionDefinition, "module" | "label" | "description">
    >,
  ) => void;
  deletePermission: (key: Permission) => void;
  addSlotConfig: (config: SlotConfig) => void;
  addIcdCode: (code: string, description: string) => void;

  resetDemo: () => void;
  nextOrderId: () => string;
}

const Ctx = React.createContext<DataStore | null>(null);

/**
 * The sample data starts fresh on every page load. Nothing is read from or written to the browser's
 * storage (N3): patient and order data must not stay on a shared laptop.
 */
function loadInitial(): State {
  return createSeedState();
}

/** Older versions saved the sample state in localStorage. Remove what they left behind. */
function clearLeftoverState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<State>(loadInitial);
  const actorRef = React.useRef<Actor>({ name: "System", roleLabel: "System" });
  const stateRef = React.useRef(state);
  React.useLayoutEffect(() => {
    stateRef.current = state;
  });

  React.useEffect(() => {
    clearLeftoverState();
  }, []);

  const mutate = React.useCallback((fn: (draft: State) => void) => {
    setState((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
  }, []);

  const pushAudit = (
    draft: State,
    category: AuditCategory,
    action: string,
    detail: string,
    opts: { entityId?: string; sensitive?: boolean } = {},
  ) => {
    const ev: AuditEvent = {
      id: uid("ev"),
      at: demoNowStamp(),
      actorName: actorRef.current.name,
      actorRole: actorRef.current.roleLabel,
      category,
      action,
      detail,
      entityId: opts.entityId,
      sensitive: opts.sensitive ?? false,
    };
    draft.audit.unshift(ev);
  };

  const notify = (
    draft: State,
    audience: ("clinic" | "doctor" | "technician" | "operations")[],
    title: string,
    body: string,
    route?: string,
  ) => {
    draft.notifications.unshift({
      id: uid("n"),
      audience,
      title,
      body,
      at: demoNowStamp(),
      read: false,
      route,
    });
  };

  const withOrder = (draft: State, orderId: string) => {
    const o = draft.orders.find((x) => x.id === orderId);
    if (!o) throw new Error(`Order ${orderId} not found`);
    return o;
  };

  const pushHistory = (o: Order, status: AppointmentRecord["status"]) => {
    if (!o.appointment) return;
    o.appointmentHistory = o.appointmentHistory ?? [];
    o.appointmentHistory.unshift({
      id: uid("ah"),
      date: o.appointment.date,
      windowId: o.appointment.windowId,
      locationId: o.diagoneLocationId,
      assignedTests: o.tests.length,
      scheduledOn: DEMO_TODAY,
      status,
      editedAt: demoNowStamp(),
      editor: actorRef.current.name,
    });
  };

  const nextOrderId = React.useCallback(() => {
    const max = state.orders.reduce(
      (m, o) => Math.max(m, Number(o.id.split("-")[1]) || 0),
      24000,
    );
    return `DG-${max + 1}`;
  }, [state.orders]);

  const store: DataStore = React.useMemo(() => {
    const api: Omit<DataStore, keyof State> = {
      setActor: (actor) => {
        actorRef.current = actor;
      },
      log: (category, action, detail, opts) =>
        mutate((d) => pushAudit(d, category, action, detail, opts)),

      addPatient: (p) => {
        const patient: Patient = {
          ...p,
          id: uid("p"),
          mrn: `LKE-${100600 + stateRef.current.patients.length}`,
        };
        mutate((d) => {
          d.patients.push(patient);
          pushAudit(
            d,
            "order",
            "Patient added",
            `${patient.firstName} ${patient.lastName} added to ${stateRef.current.practices.find((x) => x.id === patient.practiceId)?.name}.`,
            { sensitive: true },
          );
        });
        return patient;
      },

      saveDraft: (order) => {
        const draftOrder: Order = { ...order, status: "draft" };
        mutate((d) => {
          const i = d.orders.findIndex((o) => o.id === order.id);
          if (i >= 0) d.orders[i] = draftOrder;
          else d.orders.unshift(draftOrder);
          pushAudit(
            d,
            "order",
            "Draft saved",
            `Order draft ${order.id} saved.`,
            { entityId: order.id },
          );
        });
        return draftOrder;
      },

      submitPortalOrder: (order) => {
        const now = demoNowStamp();
        const submitted: Order = {
          ...order,
          status: "new",
          submittedAt: now,
          hold: order.appointment
            ? computeHold(order.appointment.date, now)
            : undefined,
          appointment: order.appointment
            ? { ...order.appointment, status: "requested" }
            : undefined,
        };
        mutate((d) => {
          const i = d.orders.findIndex((o) => o.id === order.id);
          if (i >= 0) d.orders[i] = submitted;
          else d.orders.unshift(submitted);
          pushHistory(submitted, "new");
          pushAudit(
            d,
            "order",
            "Order submitted",
            `${order.tests.length} test(s) requested. Window held pending insurance verification.`,
            { entityId: order.id },
          );
          notify(
            d,
            ["operations"],
            "New portal order",
            `${order.id} requested a window. Verify insurance by ${submitted.hold?.verifyBy.slice(0, 10)}.`,
            `order-${order.id}`,
          );
          d.tasks.unshift({
            id: uid("tk"),
            audience: ["operations"],
            title: `Verify insurance for ${order.id}`,
            orderId: order.id,
            due: addBusinessDays(DEMO_TODAY, 1),
            done: false,
          });
        });
        return submitted;
      },

      cancelOrder: (orderId, reason) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.status = "cancelled";
          o.cancelReason = reason;
          if (o.appointment) {
            o.appointment.status = "cancelled";
            pushHistory(o, "cancelled");
          }
          if (o.hold && o.hold.status === "active") o.hold.status = "released";
          pushAudit(d, "order", "Order cancelled", reason, {
            entityId: orderId,
          });
          notify(
            d,
            ["clinic", "doctor"],
            "Order cancelled",
            `${orderId}: ${reason}`,
            `order-${orderId}`,
          );
        }),

      setTestInsurance: (orderId, orderTestId, result, amountOwed) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          const t = o.tests.find((x) => x.id === orderTestId)!;
          t.insurance.result = result;
          if (amountOwed !== undefined) t.insurance.amountOwed = amountOwed;
          t.insurance.verifiedBy = actorRef.current.name;
          t.insurance.verifiedAt = demoNowStamp();
          const testName = testCatalog.find((x) => x.id === t.testId)?.code;
          pushAudit(
            d,
            "insurance",
            "Insurance updated",
            `${testName} marked ${result.replace("_", "-")}.`,
            { entityId: orderId, sensitive: true },
          );
          const allResolved = o.tests.every(
            (x) =>
              x.insurance.result === "covered" ||
              x.insurance.result === "self_pay",
          );
          if (allResolved && o.status === "new") {
            o.status = "insurance_verified";
            pushAudit(
              d,
              "insurance",
              "Insurance verified",
              "Every test is covered or agreed as self-pay.",
              { entityId: orderId, sensitive: true },
            );
          } else if (!allResolved && o.status === "insurance_verified") {
            o.status = "new";
          }
        }),

      setCallConfirmed: (orderId, value) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.patientCallConfirmed = value;
          if (value)
            pushAudit(
              d,
              "booking",
              "Patient called",
              "Patient confirmed the appointment by phone.",
              { entityId: orderId },
            );
        }),

      confirmBooking: (orderId, technicianId) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          if (!o.appointment) return;
          o.appointment.technicianId = technicianId;
          o.appointment.status = "scheduled";
          if (o.hold) o.hold.status = "confirmed";
          o.status = "scheduled";
          pushHistory(o, "confirmed");
          d.tasks.forEach((t) => {
            if (t.orderId === orderId && t.audience.includes("operations"))
              t.done = true;
          });
          pushAudit(
            d,
            "booking",
            "Booking confirmed",
            `Technician ${technicianId} assigned for ${o.appointment.date} ${o.appointment.windowId}.`,
            { entityId: orderId },
          );
          notify(
            d,
            ["clinic", "doctor"],
            "Booking confirmed",
            `${orderId} confirmed for ${o.appointment.date}.`,
            `order-${orderId}`,
          );
          notify(
            d,
            ["technician"],
            "New session assigned",
            `${orderId} on ${o.appointment.date}.`,
            `order-${orderId}`,
          );
        }),

      moveWindow: (orderId, date, windowId) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.appointment = {
            id: o.appointment?.id ?? uid("ap"),
            date,
            windowId,
            status: "requested",
          };
          o.hold = computeHold(date);
          if (o.status !== "insurance_verified") o.status = "new";
          o.patientCallConfirmed = false;
          pushHistory(o, "rescheduled");
          pushAudit(
            d,
            "booking",
            "Moved to a later window",
            `New window ${date} ${windowId}. Hold recalculated.`,
            { entityId: orderId },
          );
          notify(
            d,
            ["clinic", "doctor"],
            "Appointment moved",
            `${orderId} moved to ${date}.`,
            `order-${orderId}`,
          );
        }),

      switchToSelfPay: (orderId) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.insurancePaymentType = "self_pay";
          for (const t of o.tests) {
            if (
              t.insurance.result === "checking" ||
              t.insurance.result === "denied"
            ) {
              t.insurance.result = "self_pay";
              t.insurance.amountOwed =
                d.practices
                  .find((p) => p.id === o.practiceId)
                  ?.customPanel.find((c) => c.testId === t.testId)?.price ?? 0;
            }
          }
          if (o.status === "new") o.status = "insurance_verified";
          pushAudit(
            d,
            "insurance",
            "Switched to self-pay",
            "Patient agreed to self-pay for the open tests.",
            { entityId: orderId, sensitive: true },
          );
        }),

      updateIntake: (id, patch) =>
        mutate((d) => {
          const it = d.intake.find((x) => x.id === id)!;
          Object.assign(it, patch);
          if (patch.status === "deleted")
            pushAudit(
              d,
              "intake",
              "Intake item deleted",
              `${id} removed from the inbox.`,
              { entityId: id },
            );
          else if (patch.tag)
            pushAudit(
              d,
              "intake",
              "Intake tagged",
              `${id} tagged ${patch.tag}.`,
              { entityId: id },
            );
          else if (patch.matchedPracticeId)
            pushAudit(
              d,
              "intake",
              "Caller ID assigned",
              `${it.from} assigned to a practice.`,
              { entityId: id },
            );
        }),

      convertIntake: (intakeId, order, booking, missingInfo) => {
        const created: Order = booking
          ? {
              ...order,
              status: "scheduled",
              submittedAt: demoNowStamp(),
              appointment: {
                id: uid("ap"),
                date: booking.date,
                windowId: booking.windowId,
                technicianId: booking.technicianId,
                status: "scheduled",
              },
              patientCallConfirmed: true,
            }
          : { ...order, status: "needs_information", missingInfo };
        mutate((d) => {
          d.orders.unshift(created);
          const it = d.intake.find((x) => x.id === intakeId);
          if (it) {
            it.status = booking ? "converted" : "needs_information";
            it.orderId = created.id;
          }
          pushAudit(
            d,
            "intake",
            booking
              ? "Order placed from referral"
              : "Held for missing information",
            booking
              ? `Booked directly for ${booking.date} ${booking.windowId}, technician ${booking.technicianId}.`
              : (missingInfo ?? ""),
            { entityId: created.id },
          );
          if (booking)
            notify(
              d,
              ["clinic", "doctor"],
              "Referral received and booked",
              `${created.id} booked for ${booking.date}.`,
              `order-${created.id}`,
            );
        });
        return created;
      },

      resendDelivery: (orderId, deliveryId, destination) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          const dl = o.report?.deliveries.find((x) => x.id === deliveryId);
          if (!dl || !o.report) return;
          dl.status = "delivered";
          dl.attemptedAt = demoNowStamp();
          dl.error = undefined;
          if (destination) dl.destination = destination;
          if (o.report.deliveries.every((x) => x.status === "delivered"))
            o.status = "delivered";
          pushAudit(
            d,
            "report",
            "Report resent",
            `${dl.channel.toUpperCase()} to ${dl.destination} delivered.`,
            { entityId: orderId },
          );
        }),

      generateInvoice: (practiceId, periodStart, periodEnd) => {
        const practice = stateRef.current.practices.find(
          (p) => p.id === practiceId,
        )!;
        const eligible = stateRef.current.orders.filter(
          (o) =>
            o.practiceId === practiceId &&
            !o.invoiceId &&
            o.appointment &&
            o.appointment.date >= periodStart &&
            o.appointment.date <= periodEnd &&
            o.tests.some((t) => t.status === "performed"),
        );
        if (eligible.length === 0) return null;
        const id = `INV-${periodStart.slice(0, 7)}-${practice.name.slice(0, 3).toUpperCase()}-${Math.floor(Math.random() * 90 + 10)}`;
        const lines = eligible.flatMap((o) => {
          const p = stateRef.current.patients.find(
            (x) => x.id === o.patientId,
          )!;
          return o.tests
            .filter((t) => t.status === "performed")
            .map((t) => ({
              orderId: o.id,
              patientLabel: patientShortLabel(p),
              testId: t.testId,
              cpt: testCatalog.find((x) => x.id === t.testId)!.cpt,
              serviceDate: o.appointment!.date,
              amount:
                practice.customPanel.find((c) => c.testId === t.testId)
                  ?.price ?? 0,
            }));
        });
        const invoice: Invoice = {
          id,
          practiceId,
          periodStart,
          periodEnd,
          status: "draft",
          lines,
        };
        mutate((d) => {
          d.invoices.unshift(invoice);
          for (const o of d.orders)
            if (eligible.some((e) => e.id === o.id)) {
              o.invoiceId = id;
              if (o.status === "delivered") o.status = "closed";
            }
          pushAudit(
            d,
            "billing",
            "Invoice generated",
            `${id} for ${practice.name}: ${lines.length} line(s).`,
            { entityId: id },
          );
        });
        return invoice;
      },

      setInvoiceStatus: (id, status, note) =>
        mutate((d) => {
          const inv = d.invoices.find((x) => x.id === id)!;
          inv.status = status;
          if (status === "issued") inv.issuedAt = demoNowStamp();
          if (note) inv.settledNote = note;
          pushAudit(
            d,
            "billing",
            `Invoice ${status.replace("_", " ")}`,
            note ?? id,
            { entityId: id },
          );
        }),

      startSession: (orderId) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.status = "test_in_progress";
          if (o.appointment) {
            o.appointment.status = "in_progress";
            o.appointment.startedAt = demoNowStamp();
          }
          pushAudit(
            d,
            "testing",
            "Session started",
            "Patient checked in. Session timer started.",
            { entityId: orderId },
          );
        }),

      markNoShow: (orderId) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.status = "no_show";
          if (o.appointment) o.appointment.status = "no_show";
          pushHistory(o, "no_show");
          pushAudit(
            d,
            "testing",
            "No show",
            "Patient did not attend. Operations will reschedule or cancel.",
            { entityId: orderId },
          );
          notify(
            d,
            ["operations", "clinic"],
            "Patient no-show",
            `${orderId}: reschedule or cancel.`,
            `order-${orderId}`,
          );
        }),

      saveMedicalHistory: (orderId, response) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.results = {
            ...(o.results ?? {
              submittedAt: "",
              submittedBy: "",
              testingInfoSignatures: [],
              dueDate: "",
            }),
            medicalHistory: response,
          };
          pushAudit(
            d,
            "testing",
            "Medical history recorded",
            `Question set v${response.questionSetVersion}, ${response.answers.length} answers.`,
            { entityId: orderId, sensitive: true },
          );
        }),

      setTestOutcome: (orderId, orderTestId, status, notes, declination) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          const t = o.tests.find((x) => x.id === orderTestId)!;
          t.status = status;
          t.notes = notes;
          t.declination = declination;
          const code = testCatalog.find((x) => x.id === t.testId)?.code;
          pushAudit(
            d,
            "testing",
            status === "declined"
              ? "Test declined"
              : status === "pending"
                ? "Test outcome reset"
                : "Test performed",
            `${code}${declination ? `: ${declination.reason}` : ""}`,
            { entityId: orderId },
          );
          if (declination)
            pushAudit(
              d,
              "signature",
              "Declination signed",
              `Patient signed the ${code} declination report.`,
              { entityId: orderId, sensitive: true },
            );
        }),

      addResultFile: (orderId, orderTestId, file) =>
        mutate((d) => {
          const t = withOrder(d, orderId).tests.find(
            (x) => x.id === orderTestId,
          )!;
          t.resultFiles.push(file);
          pushAudit(d, "testing", "Result uploaded", file.fileName, {
            entityId: orderId,
          });
        }),

      removeResultFile: (orderId, orderTestId, fileId) =>
        mutate((d) => {
          const t = withOrder(d, orderId).tests.find(
            (x) => x.id === orderTestId,
          )!;
          t.resultFiles = t.resultFiles.filter((f) => f.id !== fileId);
        }),

      submitResults: (orderId, signatures) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          const now = demoNowStamp();
          o.status = "pending_result";
          if (o.appointment) o.appointment.status = "completed";
          pushHistory(o, "done");
          o.results = {
            medicalHistory: o.medicalHistoryDraft ?? o.results!.medicalHistory,
            submittedAt: now,
            submittedBy: actorRef.current.name,
            testingInfoSignatures: signatures,
            dueDate: addBusinessDays(
              DEMO_TODAY,
              HOLD_RULES.reportDueBusinessDays,
            ),
          };
          o.report = emptyReport();
          const newDocs: OrderDocument[] = [
            {
              id: uid("doc"),
              kind: "testing_information",
              fileName: `Testing_information_${orderId}_v1.pdf`,
              sizeKb: 210,
              uploadedAt: now,
              uploadedBy: actorRef.current.name,
              locked: true,
              version: 1,
            },
            ...o.tests
              .filter((t) => t.status === "declined")
              .map((t) => ({
                id: uid("doc"),
                kind: "declination_report" as const,
                fileName: `Declination_${testCatalog.find((x) => x.id === t.testId)?.code}_${orderId}_v1.pdf`,
                sizeKb: 96,
                uploadedAt: now,
                uploadedBy: actorRef.current.name,
                locked: true,
                version: 1,
              })),
            {
              id: uid("doc"),
              kind: "superbill",
              fileName: `Superbill_${orderId}.pdf`,
              sizeKb: 64,
              uploadedAt: now,
              uploadedBy: "System",
            },
          ];
          o.documents.push(...newDocs);
          pushAudit(
            d,
            "signature",
            "Testing information signed",
            "Patient and technician signatures captured. Document v1 locked.",
            { entityId: orderId, sensitive: true },
          );
          pushAudit(
            d,
            "testing",
            "Results submitted",
            `${o.tests.filter((t) => t.status === "performed").length} of ${o.tests.length} tests performed.`,
            { entityId: orderId },
          );
          notify(
            d,
            ["doctor"],
            "Results ready for diagnosis",
            `${orderId} results submitted. Due ${o.results.dueDate}.`,
            `diagnosis-${orderId}`,
          );
          d.tasks.unshift({
            id: uid("tk"),
            audience: ["doctor"],
            title: `Diagnose ${orderId}`,
            orderId,
            due: o.results.dueDate,
            done: false,
          });
        }),

      saveDiagnosis: (orderId, report) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.report = { ...report, savedAt: demoNowStamp() };
          if (o.status === "pending_result") o.status = "report_in_progress";
          pushAudit(
            d,
            "report",
            "Diagnosis draft saved",
            `Report v${report.version} draft.`,
            { entityId: orderId, sensitive: true },
          );
        }),

      finalizeReport: (orderId, report, signature, onDelivery) => {
        const order = stateRef.current.orders.find((o) => o.id === orderId)!;
        const practice = stateRef.current.practices.find(
          (p) => p.id === order.practiceId,
        )!;
        const now = demoNowStamp();
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.report = {
            ...report,
            attested: true,
            finalizedAt: now,
            finalizedBy: actorRef.current.name,
            signature,
            deliveries: [
              {
                id: uid("dlv"),
                channel: "email",
                destination: practice.reportEmail,
                status: "queued",
                attemptedAt: now,
              },
              {
                id: uid("dlv"),
                channel: "fax",
                destination: practice.fax,
                status: "queued",
                attemptedAt: now,
              },
            ],
          };
          o.status = "result_finalized";
          o.documents.push({
            id: uid("doc"),
            kind: "final_report",
            fileName: `Final_report_${orderId}_v${report.version}.pdf`,
            sizeKb: 340,
            uploadedAt: now,
            uploadedBy: actorRef.current.name,
            locked: true,
            version: report.version,
          });
          d.tasks.forEach((t) => {
            if (t.orderId === orderId && t.audience.includes("doctor"))
              t.done = true;
          });
          pushAudit(
            d,
            "signature",
            "Report e-signed",
            `Attestation recorded as the doctor's signature (${signature.contentHash}).`,
            { entityId: orderId, sensitive: true },
          );
          pushAudit(
            d,
            "report",
            "Report finalized",
            `Final report v${report.version} published to the portal.`,
            { entityId: orderId },
          );
        });
        // Simulated delivery worker: email then fax, with retries visible in the order history.
        (["email", "fax"] as DeliveryChannel[]).forEach((channel, idx) => {
          window.setTimeout(
            () => {
              mutate((d) => {
                const o = withOrder(d, orderId);
                const dl = o.report?.deliveries.find(
                  (x) => x.channel === channel,
                );
                if (!dl) return;
                dl.status = "delivered";
                dl.attemptedAt = demoNowStamp();
                pushAudit(
                  d,
                  "report",
                  `${channel === "email" ? "Email" : "Fax"} delivered`,
                  `Final report sent to ${dl.destination}.`,
                  { entityId: orderId },
                );
                if (
                  o.report!.deliveries.every((x) => x.status === "delivered")
                ) {
                  o.status = "delivered";
                  notify(
                    d,
                    ["clinic"],
                    "Final report delivered",
                    `${orderId} final report sent by email and fax.`,
                    `order-${orderId}`,
                  );
                }
              });
              onDelivery?.(channel, true);
            },
            1200 + idx * 1300,
          );
        });
      },

      markNotificationRead: (id) =>
        mutate((d) => {
          const n = d.notifications.find((x) => x.id === id);
          if (n) n.read = true;
        }),
      markAllNotificationsRead: (role) =>
        mutate((d) => {
          d.notifications.forEach((n) => {
            if ((n.audience as string[]).includes(role)) n.read = true;
          });
        }),
      toggleTask: (id) =>
        mutate((d) => {
          const t = d.tasks.find((x) => x.id === id);
          if (t) t.done = !t.done;
        }),

      addOrderNote: (orderId, kind, text) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.notes = o.notes ?? [];
          o.notes.unshift({
            id: uid("note"),
            kind,
            author: actorRef.current.name,
            text,
            at: demoNowStamp(),
          });
          pushAudit(
            d,
            "order",
            kind === "technician"
              ? "Technician note added"
              : "Operation note added",
            text.slice(0, 120),
            { entityId: orderId },
          );
        }),
      addOrderDocument: (orderId, doc) =>
        mutate((d) => {
          withOrder(d, orderId).documents.push(doc);
          pushAudit(d, "order", "Document uploaded", doc.fileName, {
            entityId: orderId,
          });
        }),
      removeOrderDocument: (orderId, docId) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          const doc = o.documents.find((x) => x.id === docId);
          o.documents = o.documents.filter((x) => x.id !== docId);
          if (doc)
            pushAudit(d, "order", "Document removed", doc.fileName, {
              entityId: orderId,
            });
        }),
      updatePatient: (id, patch) =>
        mutate((d) => {
          const p = d.patients.find((x) => x.id === id);
          if (!p) return;
          Object.assign(p, patch);
          pushAudit(
            d,
            "order",
            "Patient details updated",
            `${p.firstName} ${p.lastName}`,
            { sensitive: true },
          );
        }),
      updateOrder: (orderId, patch, action) =>
        mutate((d) => {
          Object.assign(withOrder(d, orderId), patch);
          if (action)
            pushAudit(d, "order", action, `${orderId} updated.`, {
              entityId: orderId,
            });
        }),
      setInsuranceDetails: (orderId, details) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.insuranceProvider = details.provider;
          o.insurancePaymentType = details.paymentType;
          o.testCode = details.testCode;
          const share = o.tests.length
            ? Math.round(details.amountOwed / o.tests.length)
            : 0;
          for (const t of o.tests) {
            const verified = details.verifiedTestIds.includes(t.id);
            t.insurance.result = verified
              ? details.paymentType === "self_pay"
                ? "self_pay"
                : "covered"
              : "checking";
            t.insurance.amountOwed = share;
            if (verified) {
              t.insurance.verifiedBy = actorRef.current.name;
              t.insurance.verifiedAt = demoNowStamp();
            }
          }
          const all = o.tests.every((t) =>
            details.verifiedTestIds.includes(t.id),
          );
          if (all && o.status === "new") o.status = "insurance_verified";
          if (!all && o.status === "insurance_verified") o.status = "new";
          pushAudit(
            d,
            "insurance",
            all ? "Insurance verified" : "Insurance updated",
            `${details.verifiedTestIds.length} of ${o.tests.length} tests verified. ${details.paymentType === "self_pay" ? "Self-pay" : details.provider}. Owing $${(details.amountOwed / 100).toFixed(2)}.`,
            { entityId: orderId, sensitive: true },
          );
          if (all) {
            d.tasks.forEach((t) => {
              if (
                t.orderId === orderId &&
                t.title.startsWith("Verify insurance")
              )
                t.done = true;
            });
            d.tasks.unshift({
              id: uid("tk"),
              audience: ["operations"],
              title: `Call patient and confirm ${orderId}`,
              orderId,
              due: DEMO_TODAY,
              done: false,
            });
          }
        }),
      saveHistoryDraft: (orderId, response, signatures) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.medicalHistoryDraft = response;
          o.historySignatures = signatures;
          o.results = {
            ...(o.results ?? {
              submittedAt: "",
              submittedBy: "",
              testingInfoSignatures: [],
              dueDate: "",
            }),
            medicalHistory: response,
          };
          pushAudit(
            d,
            "testing",
            "Medical history saved",
            `${response.answers.filter((a) => a.value).length} answers, ${signatures.length} signature(s).`,
            { entityId: orderId, sensitive: true },
          );
        }),
      saveTestingSignatures: (orderId, signatures) =>
        mutate((d) => {
          withOrder(d, orderId).testingSignatures = signatures;
          pushAudit(
            d,
            "signature",
            "Testing information signed",
            `${signatures.length} signature(s) captured.`,
            { entityId: orderId, sensitive: true },
          );
        }),
      skipUndoneTests: (orderId) =>
        mutate((d) => {
          const o = withOrder(d, orderId);
          o.tests.forEach((t) => {
            if (t.status === "declined") t.status = "skipped";
          });
          pushAudit(
            d,
            "testing",
            "Undone tests skipped",
            "Declined tests will not be rebooked.",
            { entityId: orderId },
          );
        }),

      updatePractice: (id, patch) =>
        mutate((d) => {
          const p = d.practices.find((x) => x.id === id)!;
          Object.assign(p, patch);
          pushAudit(d, "admin", "Practice updated", p.name, { entityId: id });
        }),
      addPracticeLocation: (practiceId, loc) =>
        mutate((d) => {
          d.practices.find((x) => x.id === practiceId)!.locations.push(loc);
          pushAudit(d, "admin", "Location added", loc.name, {
            entityId: practiceId,
          });
        }),
      upsertContact: (practiceId, contact) =>
        mutate((d) => {
          const p = d.practices.find((x) => x.id === practiceId)!;
          const i = p.contacts.findIndex((c) => c.id === contact.id);
          if (i >= 0) p.contacts[i] = contact;
          else p.contacts.push(contact);
          pushAudit(
            d,
            "admin",
            i >= 0 ? "Contact updated" : "Contact added",
            `${contact.name} (${contact.role})`,
            { entityId: practiceId },
          );
        }),
      addProvider: (provider) =>
        mutate((d) => {
          d.providers.push(provider);
          pushAudit(
            d,
            "admin",
            "Provider added",
            `${provider.name}, NPI ${provider.npi}`,
            { entityId: provider.practiceId },
          );
        }),
      updatePanelEntry: (practiceId, testId, patch) =>
        mutate((d) => {
          const e = d.practices
            .find((x) => x.id === practiceId)!
            .customPanel.find((c) => c.testId === testId)!;
          Object.assign(e, patch);
          pushAudit(
            d,
            "admin",
            "Pricing updated",
            `${testCatalog.find((t) => t.id === testId)?.cpt} updated.`,
            { entityId: practiceId },
          );
        }),
      addBundle: (practiceId, whenCpts, billAsCpt, name, price) =>
        mutate((d) => {
          d.practices
            .find((x) => x.id === practiceId)!
            .bundles.push({ id: uid("bd"), whenCpts, billAsCpt, name, price });
          pushAudit(
            d,
            "admin",
            "Bundle configured",
            `${whenCpts.join(" + ")} billed as ${billAsCpt}.`,
            { entityId: practiceId },
          );
        }),
      addPractice: (practice) =>
        mutate((d) => {
          d.practices.unshift(practice);
          pushAudit(d, "admin", "Practice added", practice.name, {
            entityId: practice.id,
          });
        }),
      upsertUser: (user) =>
        mutate((d) => {
          const i = d.users.findIndex((u) => u.id === user.id);
          if (i >= 0) d.users[i] = user;
          else d.users.unshift(user);
          pushAudit(
            d,
            "admin",
            i >= 0 ? "User updated" : "User added",
            `${user.firstName} ${user.lastName} (${user.roleKey ?? "no role"})`,
          );
        }),
      createRole: (role) =>
        mutate((d) => {
          if (d.roles.some((r) => r.key === role.key)) return;
          d.roles.push({ ...role, builtIn: false, isSuperAdmin: false });
          pushAudit(
            d,
            "admin",
            "Role created",
            `${role.label} (${role.key}) with ${role.permissions.length} permission(s), scope ${role.scope}.`,
          );
        }),
      updateRole: (key, patch) =>
        mutate((d) => {
          const r = d.roles.find((x) => x.key === key);
          if (!r || r.isSuperAdmin) return;
          const before = new Set(r.permissions);
          Object.assign(r, patch);
          const added = r.permissions.filter((p) => !before.has(p));
          const removed = [...before].filter((p) => !r.permissions.includes(p));
          pushAudit(
            d,
            "admin",
            "Role updated",
            `${r.label}: ${added.length ? `+${added.join(", +")}` : ""}${added.length && removed.length ? "; " : ""}${removed.length ? `-${removed.join(", -")}` : ""}${!added.length && !removed.length ? "details edited" : ""}.`,
          );
        }),
      deleteRole: (key) =>
        mutate((d) => {
          const r = d.roles.find((x) => x.key === key);
          if (!r || r.builtIn || r.isSuperAdmin) return;
          d.roles = d.roles.filter((x) => x.key !== key);
          d.users.forEach((u) => {
            if (u.roleKey === key) u.roleKey = undefined;
          });
          pushAudit(d, "admin", "Role deleted", `${r.label} (${r.key}).`);
        }),
      createPermission: (perm, grantToRoles = []) =>
        mutate((d) => {
          if (d.permissions.some((p) => p.key === perm.key)) return;
          d.permissions.push({ ...perm, builtIn: false });
          for (const k of grantToRoles) {
            const r = d.roles.find((x) => x.key === k);
            if (r && !r.isSuperAdmin && !r.permissions.includes(perm.key))
              r.permissions.push(perm.key);
          }
          pushAudit(
            d,
            "admin",
            "Permission created",
            `${perm.key} (${perm.label})${grantToRoles.length ? ` granted to ${grantToRoles.join(", ")}` : ""}.`,
          );
        }),
      updatePermission: (key, patch) =>
        mutate((d) => {
          const p = d.permissions.find((x) => x.key === key);
          if (!p) return;
          Object.assign(p, patch);
          pushAudit(d, "admin", "Permission updated", key);
        }),
      deletePermission: (key) =>
        mutate((d) => {
          const p = d.permissions.find((x) => x.key === key);
          if (!p || p.builtIn) return;
          d.permissions = d.permissions.filter((x) => x.key !== key);
          d.roles.forEach(
            (r) => (r.permissions = r.permissions.filter((x) => x !== key)),
          );
          pushAudit(
            d,
            "admin",
            "Permission deleted",
            `${key} removed from every role.`,
          );
        }),
      addSlotConfig: (config) =>
        mutate((d) => {
          d.slotConfigs.push(config);
          pushAudit(
            d,
            "booking",
            "Open slots generated",
            `${config.occurrence} from ${config.startDate} to ${config.endDate}, ${config.windows.length} slots a day.`,
            { entityId: config.locationId },
          );
        }),
      addIcdCode: (code, description) =>
        mutate((d) => {
          d.customIcd.push({ code, description });
          pushAudit(
            d,
            "admin",
            "Diagnostic code added",
            `${code} ${description}`,
          );
        }),

      resetDemo: () => setState(createSeedState()),
      nextOrderId,
    };
    return { ...state, ...api };
  }, [state, mutate, nextOrderId]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useData(): DataStore {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}
