"use client";

import * as React from "react";
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  FileText,
  History,
  MapPin,
  ClipboardCheck,
  Printer,
  UserCheck,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import type { OrderDocument } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Banner, Section } from "@/components/shared/Section";
import { InfoRows } from "@/components/shared/Form";
import {
  ClosedDayPill,
  OrderStatusPill,
  Pill,
} from "@/components/shared/StatusPill";
import { MaskedField } from "@/components/shared/MaskedField";
import { Button } from "@/components/ui/button";
import { LineTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  documentUrl,
  isOpenableKind,
  preparationUrl,
  resultFileUrl,
} from "@/lib/orders-api";
import {
  INSURANCE_META,
  PREPARATION_HOW,
  TEST_STATUS_META,
  patientName,
} from "@/lib/order-status";
import { fmtStamp, fmtTime, fmtUS } from "@/lib/dates";
import { formatCurrency } from "@/lib/utils";
import { DOC_LABEL } from "./Documents";
import { CancelOrderDialog } from "./CancelOrderDialog";
import { InsuranceEditor } from "./ops/InsuranceEditor";
import { AssignTechnician } from "./ops/AssignTechnician";
import { PreparationGivenDialog } from "./PreparationGivenDialog";
import { HearingTestDialog } from "./HearingTestDialog";
import { MoveDialog } from "./ops/MoveDialog";
import { MoveToTodayDialog } from "./ops/MoveToTodayDialog";
import { NextStepCard } from "./NextStepCard";

type Tab =
  "appointment" | "patient" | "order" | "insurance" | "documents" | "activity";

/** Statuses an order can be cancelled from (the API enforces the same list). */
const CANCELLABLE = [
  "draft",
  "received",
  "needs_information",
  "new",
  "insurance_verified",
  "scheduled",
  "no_show",
];

/** The API allows these changes only before the booking is confirmed (or, for a move, up to the visit). */
const INSURANCE_EDITABLE = [
  "received",
  "needs_information",
  "new",
  "insurance_verified",
];
const MOVABLE = ["new", "insurance_verified", "scheduled", "no_show"];

/**
 * One order, read from the API. Operations can record insurance, record the patient call, assign a
 * technician and confirm, and move the time. Testing and reporting are separate flows, not on this screen yet.
 */
export function OrderDetail({
  order,
  onChanged,
}: {
  order: ApiOrder;
  onChanged: (order: ApiOrder) => void;
  onReload: () => void;
}) {
  const { role, can } = useAuth();
  const L = useCatalog();
  const patient = L.patientOf(order);
  const [tab, setTab] = React.useState<Tab>("appointment");
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [moveOpen, setMoveOpen] = React.useState(false);
  const [todayOpen, setTodayOpen] = React.useState(false);
  const [givenOpen, setGivenOpen] = React.useState(false);
  const [hearingOpen, setHearingOpen] = React.useState(false);
  const isOps = role === "operations";
  // The permission decides, as in the API, so a next step's button always has a screen to open.
  const canConfirm = can("booking:confirm");
  const canVerify = can("insurance:verify");
  const toAssign = () => {
    setTab("appointment");
    // After the tab has drawn.
    requestAnimationFrame(() =>
      document
        .getElementById("assign-technician")
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };
  // Not twice: the next step sometimes offers it itself.
  const canCancel =
    CANCELLABLE.includes(order.status) &&
    !order.nextStep?.actions.some((a) => a.key === "cancel_order") &&
    (can("order:cancel") || can("order:create"));

  const tabs: { value: Tab; label: string }[] = [
    { value: "appointment", label: "Appointment" },
    { value: "patient", label: "Patient info" },
    { value: "order", label: "Order info" },
    ...(isOps || canVerify || role === "clinic"
      ? [{ value: "insurance" as Tab, label: "Insurance" }]
      : []),
    { value: "documents", label: "Documents" },
    { value: "activity", label: "Activity" },
  ];

  return (
    <div>
      <PageHeader
        title={
          <>
            Order {order.orderNumber}{" "}
            <span className="font-normal text-subtle">-</span>{" "}
            {patientName(patient)}
          </>
        }
        crumbs={[
          { label: "Orders", to: "orders" },
          { label: order.orderNumber },
        ]}
        meta={<OrderStatusPill order={order} />}
        actions={
          <>
            {canCancel && (
              <Button
                variant="destructive-outline"
                onClick={() => setCancelOpen(true)}
              >
                Cancel order
              </Button>
            )}
          </>
        }
        tabs={<LineTabs value={tab} onChange={setTab} tabs={tabs} />}
      />
      <PageBody>
        <NextStepCard
          order={order}
          onChanged={onChanged}
          onInsurance={() => setTab("insurance")}
          onAssign={toAssign}
          onMove={() => setMoveOpen(true)}
          onMoveToToday={() => setTodayOpen(true)}
          onPreparation={() => setGivenOpen(true)}
          onHearingTest={() => setHearingOpen(true)}
          onCancel={() => setCancelOpen(true)}
        />
        {tab === "appointment" && (
          <AppointmentTab
            order={order}
            canConfirm={canConfirm}
            onChanged={onChanged}
            onMove={() => setMoveOpen(true)}
            onPreparation={() => setGivenOpen(true)}
          />
        )}
        {tab === "patient" && <PatientTab order={order} />}
        {tab === "order" && <OrderInfoTab order={order} />}
        {tab === "insurance" &&
          (canVerify && INSURANCE_EDITABLE.includes(order.status) ? (
            <InsuranceEditor
              key={order.version}
              order={order}
              onChanged={onChanged}
            />
          ) : (
            <InsuranceTab order={order} />
          ))}
        {tab === "documents" && <DocumentsTab order={order} />}
        {tab === "activity" && <ActivityTab order={order} />}
      </PageBody>
      <CancelOrderDialog
        order={order}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onCancelled={onChanged}
      />
      <PreparationGivenDialog
        order={order}
        open={givenOpen}
        onOpenChange={setGivenOpen}
        onMarked={onChanged}
      />
      <HearingTestDialog
        order={order}
        open={hearingOpen}
        onOpenChange={setHearingOpen}
        onUploaded={onChanged}
      />
      {canConfirm && (
        <>
          <MoveDialog
            order={order}
            open={moveOpen}
            onOpenChange={setMoveOpen}
            onMoved={onChanged}
          />
          <MoveToTodayDialog
            order={order}
            open={todayOpen}
            onOpenChange={setTodayOpen}
            onMoved={onChanged}
          />
        </>
      )}
    </div>
  );
}

const APPT_STATUS: Record<
  string,
  { label: string; tone: "blue" | "emerald" | "violet" | "neutral" | "rose" }
> = {
  requested: { label: "New", tone: "blue" },
  scheduled: { label: "Confirmed", tone: "emerald" },
  in_progress: { label: "In progress", tone: "violet" },
  completed: { label: "Done", tone: "neutral" },
  no_show: { label: "No show", tone: "rose" },
  cancelled: { label: "Canceled", tone: "rose" },
};

function AppointmentTab({
  order,
  canConfirm,
  onChanged,
  onMove,
  onPreparation,
}: {
  order: ApiOrder;
  canConfirm: boolean;
  onChanged: (o: ApiOrder) => void;
  onMove: () => void;
  onPreparation: () => void;
}) {
  const { role, can } = useAuth();
  const L = useCatalog();
  const [histOpen, setHistOpen] = React.useState(true);
  const a = order.appointment;
  const w = L.window(a?.windowId);
  const loc = L.location(order.diagoneLocationId);
  // The practice sees the date, time and place, not who is assigned (FRD F4).
  const showTech = role === "operations" || role === "technician";
  const history = order.appointmentHistory ?? [];
  const given = order.preparationGiven;
  // The sheet can be given as soon as the order is submitted. Once the warning shows, its button does this.
  const canMarkGiven =
    order.hasPreparation &&
    !given &&
    can("order:create") &&
    !order.warnings?.some((x) => x.code === "preparation_not_given");
  return (
    <div className="space-y-4">
      <Section
        title="Appointment"
        actions={
          <>
            {order.hasPreparation && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  window.open(preparationUrl(order.id), "_blank", "noopener")
                }
              >
                <Printer className="!size-3.5" /> Preparation sheet
              </Button>
            )}
            {canMarkGiven && (
              <Button size="sm" variant="outline" onClick={onPreparation}>
                Mark as given
              </Button>
            )}
            {canConfirm && a && MOVABLE.includes(order.status) && (
              <Button size="sm" variant="outline-primary" onClick={onMove}>
                Reschedule
              </Button>
            )}
          </>
        }
      >
        {a && w ? (
          <div className="grid gap-5 rounded-md border border-hairline p-4 md:grid-cols-[1fr_1.2fr]">
            <div className="space-y-2 text-[12.5px]">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold">Appointment</span>
                <Pill tone={APPT_STATUS[a.status]?.tone ?? "neutral"}>
                  {APPT_STATUS[a.status]?.label ?? a.status}
                </Pill>
                {a.onClosedDay && showTech && <ClosedDayPill />}
              </div>
              <p className="flex items-center gap-2">
                <MapPin className="size-3.5 text-primary" /> {loc?.name}
              </p>
              <p className="flex items-center gap-2">
                <CalendarClock className="size-3.5 text-primary" />
                <span className="num">
                  {new Date(`${a.date}T12:00:00`).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}{" "}
                  · {fmtTime(w.start)} – {fmtTime(w.end)}
                </span>
              </p>
              {showTech && (
                <p className="flex items-center gap-2">
                  <UserCheck className="size-3.5 text-primary" />{" "}
                  {L.technician(a.technicianId)?.name ?? (
                    <span className="text-subtle">
                      Technician not assigned yet
                    </span>
                  )}
                </p>
              )}
              {given && (
                <p className="flex items-center gap-2">
                  <ClipboardCheck className="size-3.5 shrink-0 text-primary" />
                  <span>
                    Preparation instructions given (
                    {PREPARATION_HOW[given.how].toLowerCase()}) by {given.by},{" "}
                    {fmtStamp(given.at)}
                  </span>
                </p>
              )}
            </div>
            <ul className="space-y-1.5 text-[12.5px]">
              {order.tests.map((t) => {
                const tt = t.test;
                return (
                  <li key={t.id} className="flex items-center gap-3">
                    <span className="num w-12 text-subtle">{tt.cpt}</span>
                    <span className="flex-1">{tt.name}</span>
                    {t.status !== "pending" && (
                      <Pill tone={TEST_STATUS_META[t.status].tone} dot={false}>
                        {TEST_STATUS_META[t.status].label}
                      </Pill>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="text-[12.5px] text-subtle">
            No appointment chosen yet.
          </p>
        )}
      </Section>

      {canConfirm && order.status === "insurance_verified" && (
        <div id="assign-technician">
          <AssignTechnician
            key={order.version}
            order={order}
            onChanged={onChanged}
            callNeeded={!order.patientCallConfirmed}
          />
        </div>
      )}

      {role === "clinic" && order.technicianNote && (
        <Section title="Note">
          <p className="text-[12.5px]">{order.technicianNote}</p>
        </Section>
      )}

      <section className="rounded-card border border-line-soft bg-surface shadow-card">
        <button
          type="button"
          onClick={() => setHistOpen(!histOpen)}
          className="flex w-full items-center gap-2 px-5 py-4 text-left"
        >
          <h2 className="text-[15px] font-semibold">Appointment history</h2>
          {histOpen ? (
            <ChevronUp className="size-4" />
          ) : (
            <ChevronDown className="size-4" />
          )}
        </button>
        {histOpen && (
          <Table>
            <THead>
              <TR>
                <TH>Appt date &amp; time</TH>
                <TH>Location</TH>
                <TH>Assigned tests</TH>
                <TH>Status</TH>
                <TH>Last edited</TH>
                <TH>Editor</TH>
              </TR>
            </THead>
            <TBody>
              {history.map((h) => (
                <TR key={h.id}>
                  <TD className="num">
                    {fmtUS(h.date)} ·{" "}
                    {L.window(h.windowId)
                      ? fmtTime(L.window(h.windowId)!.start)
                      : h.windowId}
                  </TD>
                  <TD>{L.location(h.locationId)?.name}</TD>
                  <TD className="num">{h.assignedTests}</TD>
                  <TD>
                    <Pill
                      tone={
                        h.status === "cancelled" || h.status === "no_show"
                          ? "rose"
                          : h.status === "confirmed"
                            ? "emerald"
                            : h.status === "done"
                              ? "neutral"
                              : h.status === "rescheduled"
                                ? "amber"
                                : "blue"
                      }
                    >
                      {h.status === "no_show"
                        ? "No show"
                        : h.status[0].toUpperCase() + h.status.slice(1)}
                    </Pill>
                  </TD>
                  <TD className="num text-[12px]">{fmtStamp(h.editedAt)}</TD>
                  <TD>{h.editor}</TD>
                </TR>
              ))}
              {history.length === 0 && (
                <TR>
                  <TD colSpan={6}>
                    <EmptyState
                      compact
                      icon={History}
                      title="No changes yet"
                      body="Edits to this order will be listed here."
                    />
                  </TD>
                </TR>
              )}
            </TBody>
          </Table>
        )}
      </section>
    </div>
  );
}

function PatientTab({ order }: { order: ApiOrder }) {
  const L = useCatalog();
  const p = L.patientOf(order);
  if (!p)
    return (
      <Section title="Patient info">
        <p className="text-[12.5px] text-subtle">
          The patient record is not available to you.
        </p>
      </Section>
    );
  return (
    <Section title="Patient info">
      <div className="grid gap-6 md:grid-cols-2">
        <InfoRows
          rows={[
            ["Full name", patientName(p)],
            [
              "MRN",
              <MaskedField
                key="m"
                value={p.mrn}
                kind="mrn"
                label="MRN"
                entityId={order.id}
              />,
            ],
            [
              "DOB",
              <MaskedField
                key="d"
                value={fmtUS(p.dob)}
                kind="dob"
                label="Date of birth"
                entityId={order.id}
              />,
            ],
            [
              "Gender",
              p.sex === "F" ? "Female" : p.sex === "M" ? "Male" : "Not stated",
            ],
            ["Language", p.language],
          ]}
        />
        <InfoRows
          rows={[
            [
              "Phone",
              <MaskedField
                key="p"
                value={p.phone}
                kind="phone"
                label="Patient phone"
                entityId={order.id}
              />,
            ],
            [
              "Email",
              <MaskedField
                key="e"
                value={p.email}
                kind="email"
                label="Patient email"
                entityId={order.id}
              />,
            ],
            [
              "Address",
              <MaskedField
                key="a"
                value={`${p.address.line1}, ${p.address.city}, ${p.address.state} ${p.address.zip}`}
                kind="address"
                label="Address"
                entityId={order.id}
              />,
            ],
            ["Insurance", p.insurance?.payer ?? "Self-pay"],
            [
              "Member ID",
              p.insurance ? (
                <MaskedField
                  key="id"
                  value={p.insurance.memberId}
                  kind="memberId"
                  label="Member ID"
                  entityId={order.id}
                />
              ) : (
                "—"
              ),
            ],
          ]}
        />
      </div>
    </Section>
  );
}

function OrderInfoTab({ order }: { order: ApiOrder }) {
  const L = useCatalog();
  const provider = L.provider(order.referringProviderId);
  const practice = L.practice(order.practiceId);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Order info">
        <div className="space-y-4 text-[12.5px]">
          <div>
            <p className="mb-1 font-medium">Requested by</p>
            <p>
              {provider?.name}{" "}
              <span className="text-subtle">· NPI {provider?.npi}</span>
            </p>
          </div>
          <div>
            <p className="mb-1 font-medium">Custom panel</p>
            <ul className="space-y-1.5">
              {order.tests.map((t) => {
                const tt = t.test;
                return (
                  <li key={t.id} className="flex items-center gap-3">
                    <span className="num w-12 text-subtle">{tt.cpt}</span>
                    <span className="flex-1">{tt.name}</span>
                    <Pill tone={TEST_STATUS_META[t.status].tone} dot={false}>
                      {TEST_STATUS_META[t.status].label}
                    </Pill>
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <p className="mb-1 font-medium">Diagnostic codes</p>
            {order.diagnosisCodes.length ? (
              <ul className="space-y-1">
                {order.diagnosisCodes.map((c) => (
                  <li key={c.code} className="flex gap-3">
                    <span className="num w-16 font-medium">{c.code}</span>
                    {c.description}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-accent">Missing</p>
            )}
          </div>
        </div>
      </Section>
      <Section title="Details">
        <InfoRows
          labelWidth="w-36"
          rows={[
            ["Practice", practice?.name],
            [
              "Practice location",
              practice?.locations.find((l) => l.id === order.practiceLocationId)
                ?.name,
            ],
            [
              "Source",
              order.source === "portal"
                ? "Portal"
                : order.source === "fax"
                  ? "Fax referral"
                  : "Email referral",
            ],
            ["Created by", `${order.createdBy} · ${fmtStamp(order.createdAt)}`],
            [
              "Submitted",
              order.submittedAt ? fmtStamp(order.submittedAt) : "Not submitted",
            ],
            [
              "Results due",
              order.results?.dueDate ? fmtUS(order.results.dueDate) : "—",
            ],
          ]}
        />
        {order.clinicalNote && (
          <div className="mt-4 text-[12.5px]">
            <p className="mb-1 font-medium">Order note</p>
            <p className="rounded-md bg-surface-2 px-3 py-2 text-muted">
              {order.clinicalNote}
            </p>
          </div>
        )}
      </Section>
    </div>
  );
}

function InsuranceTab({ order }: { order: ApiOrder }) {
  const L = useCatalog();
  const p = L.patientOf(order);
  const total = order.tests.reduce((s, t) => s + t.insurance.amountOwed, 0);
  return (
    <Section title="Insurance">
      <InfoRows
        labelWidth="w-36"
        rows={[
          [
            "Payment",
            order.insurancePaymentType === "self_pay"
              ? "Self-pay"
              : "Insurance",
          ],
          ["Insurer", order.insuranceProvider ?? p?.insurance?.payer ?? "—"],
          ["Amount owed", formatCurrency(total)],
        ]}
      />
      <div className="mt-4 overflow-hidden rounded-md border border-hairline">
        <Table>
          <THead>
            <TR>
              <TH>Test</TH>
              <TH>Result</TH>
              <TH>Amount owed</TH>
            </TR>
          </THead>
          <TBody>
            {order.tests.map((t) => (
              <TR key={t.id}>
                <TD>
                  <span className="num text-subtle">{t.test.cpt}</span>{" "}
                  {t.test.name}
                </TD>
                <TD>
                  <Pill tone={INSURANCE_META[t.insurance.result].tone}>
                    {INSURANCE_META[t.insurance.result].label}
                  </Pill>
                </TD>
                <TD className="num">
                  {formatCurrency(t.insurance.amountOwed)}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <p className="mt-3 text-[12px] text-subtle">
        Insurance is recorded by Diagone operations after the order is
        submitted.
      </p>
    </Section>
  );
}

function DocumentsTab({ order }: { order: ApiOrder }) {
  const docs: OrderDocument[] = order.documents;
  const results = order.tests.flatMap((t) =>
    t.resultFiles.map((f) => ({ test: t, file: f })),
  );
  return (
    <Section title="Documents">
      {results.length > 0 && (
        <div className="mb-4">
          <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-subtle">
            Result files
          </p>
          <ul className="space-y-1.5">
            {results.map(({ test, file }) => (
              <li
                key={file.id}
                className="flex items-center gap-2 text-[12.5px]"
              >
                <FileText className="size-3.5 text-subtle" />
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-subtle">{test.test.code}:</span>{" "}
                  <a
                    href={resultFileUrl(order.id, test.id, file.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {file.fileName}
                  </a>
                </span>
                <span className="text-[11px] text-subtle">
                  {file.uploadedBy}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {docs.some((d) => !isOpenableKind(d.kind)) && (
        <Banner tone="info" title="Generated documents cannot be opened yet">
          The testing information and declination reports are listed here.
          Opening them will work once the report PDF is built.
        </Banner>
      )}
      {docs.length === 0 ? (
        <EmptyState
          compact
          icon={FileText}
          title="No documents yet"
          body="Attach referrals, insurance cards or notes to this order."
        />
      ) : (
        <ul className="mt-3 space-y-1.5">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-2 text-[12.5px]">
              <FileText className="size-3.5 text-subtle" />
              <span className="min-w-0 flex-1 truncate">
                <span className="text-subtle">{DOC_LABEL[d.kind]}:</span>{" "}
                {isOpenableKind(d.kind) ? (
                  <a
                    href={documentUrl(order.id, d.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {d.fileName}
                  </a>
                ) : (
                  d.fileName
                )}
              </span>
              <span className="text-[11px] text-subtle">{d.uploadedBy}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** Built from the order's own record, since the audit log is not open to every role. */
function ActivityTab({ order }: { order: ApiOrder }) {
  const events: { at: string; who: string; what: string }[] = [
    { at: order.createdAt, who: order.createdBy, what: "created the order" },
    ...(order.submittedAt
      ? [
          {
            at: order.submittedAt,
            who: order.createdBy,
            what: "submitted the order",
          },
        ]
      : []),
    ...(order.appointmentHistory ?? []).map((h) => ({
      at: h.editedAt,
      who: h.editor,
      what: `set the appointment to ${h.status}`,
    })),
    ...(order.notes ?? []).map((n) => ({
      at: n.at,
      who: n.author,
      what: "added a note",
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Section title="Activity">
      <ul className="space-y-2">
        {events.map((e, i) => (
          <li
            key={`${e.at}-${i}`}
            className="flex items-start justify-between gap-3 rounded-md border border-hairline bg-surface px-3 py-2.5 text-[12.5px]"
          >
            <p>
              <span className="font-medium text-primary">{e.who}</span> {e.what}
            </p>
            <span className="num shrink-0 text-[11px] text-subtle">
              {fmtStamp(e.at)}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
