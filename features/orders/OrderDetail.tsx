"use client";
import { navigateTo } from "@/context/Router";


import * as React from "react";
import { AlertTriangle, CalendarClock, ChevronDown, ChevronUp, CircleDollarSign, ExternalLink, FileText, FlaskConical, Info, Landmark, Lock, MapPin, PlayCircle, Plus, RefreshCw, Send, Upload, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import type { DocumentKind, Order, OrderDocument } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Banner, Section } from "@/components/shared/Section";
import { CheckRow, Field, InfoRows, NoteEditor } from "@/components/shared/Form";
import { OrderStatusPill, Pill } from "@/components/shared/StatusPill";
import { MaskedField } from "@/components/shared/MaskedField";
import { FileDrop } from "@/components/shared/FileDrop";
import { ActivityFeed } from "@/components/shared/ActivityFeed";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { LineTabs } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { DocPreviewDialog, DOC_LABEL } from "./Documents";
import { CancelDialog, MessagePatientDialog, RescheduleDialog, useAssignableTechs } from "./OrderActions";
import { PatientForm, PAYERS, patientErrors, type PatientDraft } from "./PatientForm";
import { useLookups } from "@/lib/lookups";
import { INSURANCE_META, patientName, TEST_STATUS_META } from "@/lib/selectors";
import { windowById } from "@/lib/scheduling";
import { DEMO_NOW, demoNowStamp, fmtDateTime, fmtStamp, fmtTime, fmtUS } from "@/lib/dates";
import { cn, formatCurrency, uid } from "@/lib/utils";

type Tab = "appointment" | "patient" | "order" | "insurance" | "documents" | "activity";

export const TEST_TAB_KEY = "diagone-test-tab";

export function OrderDetail({ order }: { order: Order }) {
  const { role, can } = useAuth();
  const data = useData();
  const L = useLookups();
  const patient = L.patientOf(order);
  const [tab, setTab] = React.useState<Tab>("appointment");
  const [preview, setPreview] = React.useState<OrderDocument | null>(null);
  const [resultsOpen, setResultsOpen] = React.useState(false);
  const [msgOpen, setMsgOpen] = React.useState(false);
  const [resched, setResched] = React.useState<null | "move" | "follow_up" | "book">(null);
  const [cancelOpen, setCancelOpen] = React.useState(false);

  const doc = (k: DocumentKind) => [...order.documents].reverse().find((d) => d.kind === k);
  const hasResults = order.tests.some((t) => t.resultFiles.length);
  const isOps = role === "operations";
  const active = !["cancelled", "closed", "delivered", "result_finalized", "pending_result", "report_in_progress", "test_performed", "draft"].includes(order.status);
  const canChangeBooking = (isOps || role === "clinic") && active && order.status !== "test_in_progress";

  const tools: { icon: React.ElementType; label: string; onClick: () => void; enabled: boolean }[] = [
    { icon: Landmark, label: "Insurance verification", onClick: () => setTab("insurance"), enabled: isOps || role === "clinic" },
    { icon: Plus, label: "Medical history", onClick: () => (doc("testing_information") ? setPreview(doc("testing_information")!) : toast.info("Medical history not recorded yet")), enabled: !!doc("testing_information") },
    { icon: CircleDollarSign, label: "Superbill", onClick: () => doc("superbill") && setPreview(doc("superbill")!), enabled: !!doc("superbill") },
    { icon: FlaskConical, label: "Test result", onClick: () => setResultsOpen(true), enabled: hasResults },
    { icon: FileText, label: "Report", onClick: () => doc("final_report") && setPreview(doc("final_report")!), enabled: !!doc("final_report") },
  ];

  const openTest = (sub?: string) => {
    if (sub) window.sessionStorage.setItem(TEST_TAB_KEY, sub);
    if (order.status === "scheduled") data.startSession(order.id);
    navigateTo(`test-${order.id}`);
  };

  const actions = (
    <>
      {isOps && patient && (
        <Button variant="outline" onClick={() => setMsgOpen(true)}>
          <Send className="!size-3.5" /> Message patient
        </Button>
      )}
      {role === "technician" && ["scheduled", "test_in_progress"].includes(order.status) && (
        <>
          {order.status === "scheduled" && (
            <Button
              variant="outline"
              onClick={() => {
                data.markNoShow(order.id);
                toast.warning("Marked as no show", { description: "Operations will reschedule or cancel." });
              }}
            >
              No show
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                Update medical history <ChevronDown className="!size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => openTest("history")}>Medical history</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openTest("order")}>Patient order</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openTest("document")}>Documents</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button onClick={() => openTest()}>
            <PlayCircle className="!size-4" /> Perform test
          </Button>
        </>
      )}
      {role === "doctor" && order.results?.submittedAt && (
        <Button onClick={() => (navigateTo(`diagnosis-${order.id}`))}>{order.report?.finalizedAt ? "View test result" : "Open test result"}</Button>
      )}
    </>
  );

  const tabs: { value: Tab; label: string }[] = [
    { value: "appointment", label: "Appointment" },
    { value: "patient", label: "Patient info" },
    { value: "order", label: "Order info" },
    ...(isOps || role === "clinic" ? [{ value: "insurance" as Tab, label: "Insurance" }] : []),
    { value: "documents", label: "Documents" },
    { value: "activity", label: "Activity log" },
  ];

  return (
    <div>
      <PageHeader
        title={
          <>
            Order {order.id} <span className="font-normal text-subtle">-</span> {patientName(patient)}
          </>
        }
        crumbs={[{ label: "Orders", to: "orders" }, { label: order.id }]}
        meta={<OrderStatusPill order={order} />}
        tools={tools.map((t) => (
          <Tooltip key={t.label} content={t.enabled ? t.label : `${t.label} (not available yet)`}>
            <button type="button" onClick={t.onClick} disabled={!t.enabled} aria-label={t.label} className="grid size-7 place-items-center rounded text-primary transition hover:bg-primary-soft disabled:text-slate-300 disabled:hover:bg-transparent">
              <t.icon className="size-4" />
            </button>
          </Tooltip>
        ))}
        actions={actions}
        tabs={<LineTabs value={tab} onChange={setTab} tabs={tabs} />}
      />
      <PageBody>
        <OrderBanners order={order} onBook={() => setResched("book")} onFollowUp={() => setResched("follow_up")} onReschedule={() => setResched("move")} onCancel={() => setCancelOpen(true)} onInsurance={() => setTab("insurance")} />
        {tab === "appointment" && <AppointmentTab order={order} canChange={canChangeBooking} onReschedule={() => setResched("move")} onCancel={() => setCancelOpen(true)} />}
        {tab === "patient" && <PatientTab order={order} />}
        {tab === "order" && <OrderInfoTab order={order} />}
        {tab === "insurance" && <InsuranceTab order={order} editable={can("insurance:verify") && ["new", "insurance_verified", "needs_information"].includes(order.status)} />}
        {tab === "documents" && <DocumentsTab order={order} onOpen={setPreview} />}
        {tab === "activity" && <ActivityTab order={order} />}
      </PageBody>
      <DocPreviewDialog order={order} doc={preview} onClose={() => setPreview(null)} />
      <TestResultsDialog order={order} open={resultsOpen} onOpenChange={setResultsOpen} />
      <MessagePatientDialog order={order} open={msgOpen} onOpenChange={setMsgOpen} />
      {resched && <RescheduleDialog order={order} mode={resched} open={!!resched} onOpenChange={(v) => !v && setResched(null)} />}
      <CancelDialog order={order} open={cancelOpen} onOpenChange={setCancelOpen} />
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function OrderBanners({ order, onBook, onFollowUp, onReschedule, onCancel, onInsurance }: { order: Order; onBook: () => void; onFollowUp: () => void; onReschedule: () => void; onCancel: () => void; onInsurance: () => void }) {
  const { role } = useAuth();
  const data = useData();
  const isOps = role === "operations";
  const out: React.ReactNode[] = [];
  const pastDecision = order.hold && order.hold.status === "active" && DEMO_NOW >= order.hold.decisionDeadline;

  if (order.status === "cancelled") out.push(<Banner key="c" tone="danger" title="Order cancelled">{order.cancelReason}</Banner>);
  if (order.status === "needs_information")
    out.push(
      <Banner key="ni" tone="warning" icon={<AlertTriangle className="mt-0.5 size-4 text-amber-600" />} title="Pending: missing information" actions={isOps ? <Button size="sm" variant="outline" onClick={onBook}>Information received, book appointment</Button> : role === "clinic" ? <span className="text-[12px]">Upload the missing items on the Documents tab.</span> : undefined}>
        {order.missingInfo}
      </Banner>,
    );
  if (isOps && order.status === "new" && order.hold)
    out.push(
      pastDecision ? (
        <Banner
          key="dd"
          tone="danger"
          icon={<AlertTriangle className="mt-0.5 size-4 text-rose-600" />}
          title="Decision deadline passed"
          actions={
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  data.switchToSelfPay(order.id);
                  toast.success("Switched to self-pay");
                }}
              >
                Switch to self-pay
              </Button>
              <Button size="sm" variant="outline" onClick={onReschedule}>
                Move to a later window
              </Button>
              <Button size="sm" variant="destructive-outline" onClick={onCancel}>
                Cancel
              </Button>
            </>
          }
        >
          Insurance is still unverified two business days before the visit. Choose self-pay, a later window or cancel. The hold is released {fmtDateTime(order.hold.releaseAt)}.
        </Banner>
      ) : (
        <Banner key="h" tone="info" icon={<Info className="mt-0.5 size-4 text-sky-600" />} title="Slot held pending insurance verification" actions={<Button size="sm" variant="outline" onClick={onInsurance}>Verify insurance</Button>}>
          Verify by {fmtDateTime(order.hold.verifyBy)}. Decision deadline {fmtDateTime(order.hold.decisionDeadline)}; unconfirmed holds are released {fmtDateTime(order.hold.releaseAt)}.
        </Banner>
      ),
    );
  if (isOps && order.status === "insurance_verified" && !order.patientCallConfirmed)
    out.push(
      <Banner
        key="call"
        tone="info"
        icon={<Info className="mt-0.5 size-4 text-sky-600" />}
        title="Call patient to confirm the appointment"
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              data.setCallConfirmed(order.id, true);
              toast.success("Patient confirmed", { description: "Assign a technician to finish booking." });
            }}
          >
            Confirm
          </Button>
        }
      >
        This order has 1 scheduled appointment waiting to be confirmed. Please call the patient and confirm the booking before assigning a technician.
      </Banner>,
    );
  const declined = order.tests.filter((t) => t.status === "declined");
  if (isOps && declined.length && order.results?.submittedAt)
    out.push(
      <Banner
        key="undone"
        tone="warning"
        icon={<AlertTriangle className="mt-0.5 size-4 text-amber-600" />}
        title="Undone test"
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                data.skipUndoneTests(order.id);
                toast.success("Undone tests skipped");
              }}
            >
              Skip undone tests
            </Button>
            <Button size="sm" onClick={onFollowUp}>
              Book another appointment
            </Button>
          </>
        }
      >
        This order has {declined.length} diagnostic test{declined.length > 1 ? "s" : ""} waiting to be performed due to patient declination.
      </Banner>,
    );
  if (order.status === "no_show")
    out.push(
      <Banner key="ns" tone="warning" title="Patient did not attend" actions={isOps ? <><Button size="sm" variant="outline" onClick={onReschedule}>Reschedule</Button><Button size="sm" variant="destructive-outline" onClick={onCancel}>Cancel</Button></> : undefined}>
        Operations will reschedule or cancel this appointment.
      </Banner>,
    );
  const failed = order.report?.deliveries.filter((d) => d.status === "failed") ?? [];
  if (failed.length && (isOps || role === "clinic"))
    out.push(
      <Banner
        key="df"
        tone="danger"
        icon={<AlertTriangle className="mt-0.5 size-4 text-rose-600" />}
        title="Report delivery failed"
        actions={
          isOps
            ? failed.map((d) => (
                <Button
                  key={d.id}
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    data.resendDelivery(order.id, d.id);
                    toast.success("Report resent", { description: `${d.channel.toUpperCase()} to ${d.destination}` });
                  }}
                >
                  <RefreshCw className="!size-3.5" /> Resend {d.channel}
                </Button>
              ))
            : undefined
        }
      >
        {failed.map((d) => `${d.channel === "fax" ? "Fax" : "Email"} to ${d.destination}: ${d.error ?? "failed"}`).join(". ")}
      </Banner>,
    );
  if (!out.length) return null;
  return <div className="space-y-2">{out}</div>;
}

/* ------------------------------------------------------------------------ */

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const start = new Date();
  const [hh, mm, ss] = since.slice(11, 19).split(":").map(Number);
  start.setHours(hh, mm, ss || 0, 0);
  const secs = Math.max(0, Math.floor((now - start.getTime()) / 1000));
  const fmt = [Math.floor(secs / 3600), Math.floor((secs % 3600) / 60), secs % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return <span className="num rounded bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700">{fmt}</span>;
}

function AppointmentTab({ order, canChange, onReschedule, onCancel }: { order: Order; canChange: boolean; onReschedule: () => void; onCancel: () => void }) {
  const { role } = useAuth();
  const L = useLookups();
  const isOps = role === "operations";
  const [histOpen, setHistOpen] = React.useState(true);
  const a = order.appointment;
  const w = windowById(a?.windowId);
  const loc = L.location(order.diagoneLocationId);
  const history = order.appointmentHistory ?? [];
  const count = Math.max(1, history.filter((h) => h.status !== "rescheduled").length);
  const apptStatus: Record<string, { label: string; tone: "blue" | "emerald" | "violet" | "neutral" | "rose" }> = {
    requested: { label: "New", tone: "blue" },
    scheduled: { label: "Confirmed", tone: "emerald" },
    in_progress: { label: "In progress", tone: "violet" },
    completed: { label: "Done", tone: "neutral" },
    no_show: { label: "No show", tone: "rose" },
    cancelled: { label: "Canceled", tone: "rose" },
  };
  return (
    <div className="space-y-4">
      <Section
        title="Appointment"
        actions={
          canChange && a ? (
            <>
              <Button size="sm" variant="outline-primary" onClick={onReschedule}>
                Reschedule
              </Button>
              <Button size="sm" variant="destructive-outline" onClick={onCancel}>
                Cancel appointment
              </Button>
            </>
          ) : undefined
        }
      >
        {a && w ? (
          <div className="grid gap-5 rounded-md border border-hairline p-4 md:grid-cols-[1fr_1.2fr]">
            <div className="space-y-2 text-[12.5px]">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold">Appointment {count}</span>
                <Pill tone={apptStatus[a.status].tone}>{apptStatus[a.status].label}</Pill>
                {a.status === "in_progress" && a.startedAt && <Elapsed since={a.startedAt} />}
              </div>
              <p className="flex items-center gap-2">
                <MapPin className="size-3.5 text-primary" /> {loc?.name}
              </p>
              <p className="flex items-center gap-2">
                <CalendarClock className="size-3.5 text-primary" />
                <span className="num">
                  {new Date(`${a.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })} · {fmtTime(w.start)} – {fmtTime(w.end)}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <UserCheck className="size-3.5 text-primary" /> {L.technician(a.technicianId)?.name ?? <span className="text-subtle">Technician not assigned yet</span>}
              </p>
              {isOps && order.hold && order.hold.status === "active" && (
                <p className="rounded bg-slate-50 px-2 py-1.5 text-[11.5px] text-muted">
                  Hold: verify by {fmtDateTime(order.hold.verifyBy)} · release {fmtDateTime(order.hold.releaseAt)}
                </p>
              )}
            </div>
            <ul className="space-y-1.5 text-[12.5px]">
              {order.tests.map((t) => {
                const tt = L.test(t.testId)!;
                return (
                  <li key={t.id} className="flex items-center gap-3">
                    <span className="num w-12 text-subtle">{tt.cpt}</span>
                    <span className="flex-1">{tt.name}</span>
                    {t.status !== "pending" && <Pill tone={TEST_STATUS_META[t.status].tone} dot={false}>{TEST_STATUS_META[t.status].label}</Pill>}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="text-[12.5px] text-subtle">No appointment booked yet.</p>
        )}
      </Section>

      {isOps && order.status === "insurance_verified" && <AssignTechnician order={order} />}

      <section className="rounded-md border border-hairline bg-surface">
        <button type="button" onClick={() => setHistOpen(!histOpen)} className="flex w-full items-center gap-2 px-5 py-4 text-left">
          <h2 className="text-[15px] font-semibold">Appointment history</h2>
          {histOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>
        {histOpen && (
          <Table>
            <THead>
              <TR>
                <TH>Appt date &amp; time</TH>
                <TH>Location</TH>
                <TH>Assigned tests</TH>
                <TH>Scheduled date</TH>
                <TH>Status</TH>
                <TH>Last edited</TH>
                <TH>Editor</TH>
              </TR>
            </THead>
            <TBody>
              {history.map((h) => (
                <TR key={h.id}>
                  <TD className="num">
                    {fmtUS(h.date)} · {fmtTime(windowById(h.windowId)!.start)}
                  </TD>
                  <TD>{L.location(h.locationId)?.name.replace("Diagone ", "")}</TD>
                  <TD className="num">{h.assignedTests}</TD>
                  <TD className="num">{fmtUS(h.scheduledOn)}</TD>
                  <TD>
                    <Pill tone={h.status === "cancelled" || h.status === "no_show" ? "rose" : h.status === "confirmed" ? "emerald" : h.status === "done" ? "neutral" : h.status === "rescheduled" ? "amber" : "blue"}>{h.status === "no_show" ? "No show" : h.status[0].toUpperCase() + h.status.slice(1)}</Pill>
                  </TD>
                  <TD className="num text-[12px]">{fmtStamp(h.editedAt)}</TD>
                  <TD>{h.editor}</TD>
                </TR>
              ))}
              {history.length === 0 && (
                <TR>
                  <TD colSpan={7} className="py-6 text-center text-subtle">
                    No changes yet.
                  </TD>
                </TR>
              )}
            </TBody>
          </Table>
        )}
      </section>

      {(isOps || role === "technician") && <NoteCard order={order} kind="technician" />}
      {role === "clinic" && order.technicianNote && (
        <Section title="Note">
          <p className="text-[12.5px]">{order.technicianNote}</p>
        </Section>
      )}
    </div>
  );
}

function AssignTechnician({ order }: { order: Order }) {
  const data = useData();
  const techs = useAssignableTechs(order);
  const [tech, setTech] = React.useState("");
  const ready = order.patientCallConfirmed;
  return (
    <Section title="Assign technician">
      {!ready ? (
        <p className="text-[12.5px] text-subtle">Call the patient and confirm the appointment first. The technician list unlocks after confirmation.</p>
      ) : techs.length === 0 ? (
        <Banner tone="warning" title="No technician is free for this window">
          Everyone skilled in these tests is booked. Move the appointment to another window.
        </Banner>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Technician" hint="Filtered to this location, skilled in every test on the order and free in this window." className="w-72">
            <Select value={tech} onValueChange={setTech}>
              <SelectTrigger>
                <SelectValue placeholder="Select technician" />
              </SelectTrigger>
              <SelectContent>
                {techs.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Button
            disabled={!tech}
            onClick={() => {
              data.confirmBooking(order.id, tech);
              toast.success("Booking confirmed", { description: `${techs.find((t) => t.id === tech)?.name} assigned. The practice and technician were notified.` });
            }}
          >
            Confirm booking
          </Button>
        </div>
      )}
    </Section>
  );
}

function NoteCard({ order, kind }: { order: Order; kind: "technician" | "operation" }) {
  const { role } = useAuth();
  const data = useData();
  const [text, setText] = React.useState("");
  const notes = (order.notes ?? []).filter((n) => n.kind === kind);
  const canWrite = role === "operations" || (role === "technician" && kind === "technician");
  return (
    <Section title={kind === "technician" ? "Technician note" : "Operation note"}>
      {canWrite && (
        <div className="space-y-2">
          <NoteEditor value={text} onChange={setText} placeholder={kind === "technician" ? "Enter note for technician" : "Enter operation note"} rows={3} />
          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={!text.trim()}
              onClick={() => {
                data.addOrderNote(order.id, kind, text.trim());
                if (kind === "technician") data.updateOrder(order.id, { technicianNote: text.trim() });
                setText("");
                toast.success("Note added");
              }}
            >
              Add note
            </Button>
          </div>
        </div>
      )}
      <ul className={cn("space-y-2", canWrite && "mt-3")}>
        {notes.map((n) => (
          <li key={n.id} className="rounded-md border border-hairline px-3 py-2 text-[12.5px]">
            <p>
              <span className="font-medium text-primary">{n.author}</span> <span className="text-subtle">· {fmtStamp(n.at)}</span>
            </p>
            <p className="mt-0.5">{n.text}</p>
          </li>
        ))}
        {notes.length === 0 && !canWrite && <p className="text-[12.5px] text-subtle">No notes.</p>}
      </ul>
    </Section>
  );
}

/* ------------------------------------------------------------------------ */

function PatientTab({ order }: { order: Order }) {
  const { can } = useAuth();
  const data = useData();
  const L = useLookups();
  const p = L.patientOf(order);
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<PatientDraft | null>(null);
  const [tried, setTried] = React.useState(false);
  if (!p) return null;
  const canEdit = can("phi:view_contact");
  return (
    <>
      <Section
        title="Patient info"
        onEdit={
          canEdit
            ? () => {
                const { id: _i, mrn: _m, ...rest } = p;
                void _i;
                void _m;
                setDraft(rest);
                setTried(false);
                setOpen(true);
              }
            : undefined
        }
      >
        <div className="grid gap-6 md:grid-cols-2">
          <InfoRows
            rows={[
              ["Full name", patientName(p)],
              ["MRN", <MaskedField key="m" value={p.mrn} kind="mrn" label="MRN" entityId={order.id} />],
              ["DOB", <MaskedField key="d" value={fmtUS(p.dob)} kind="dob" label="Date of birth" entityId={order.id} />],
              ["Gender", p.sex === "F" ? "Female" : p.sex === "M" ? "Male" : "Not stated"],
              ["Language", p.language],
            ]}
          />
          <InfoRows
            rows={[
              ["Phone", <MaskedField key="p" value={p.phone} kind="phone" label="Patient phone" entityId={order.id} />],
              ["Email", <MaskedField key="e" value={p.email} kind="email" label="Patient email" entityId={order.id} />],
              ["Address", <MaskedField key="a" value={`${p.address.line1}, ${p.address.city}, ${p.address.state} ${p.address.zip}`} kind="address" label="Address" entityId={order.id} />],
              ["Insurance", p.insurance?.payer ?? "Self-pay"],
              ["Member ID", p.insurance ? <MaskedField key="id" value={p.insurance.memberId} kind="memberId" label="Member ID" entityId={order.id} /> : "—"],
            ]}
          />
        </div>
      </Section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="Edit patient"
          className="max-w-2xl"
          footer={
            <>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setTried(true);
                  if (!draft || Object.values(patientErrors(draft)).some(Boolean)) return;
                  data.updatePatient(p.id, draft);
                  toast.success("Patient updated");
                  setOpen(false);
                }}
              >
                Save
              </Button>
            </>
          }
        >
          {draft && <PatientForm value={draft} onChange={setDraft} showErrors={tried} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function OrderInfoTab({ order }: { order: Order }) {
  const L = useLookups();
  const provider = L.provider(order.referringProviderId);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Order info">
        <div className="space-y-4 text-[12.5px]">
          <div>
            <p className="mb-1 font-medium">Requested by</p>
            <p>
              {provider?.name} <span className="text-subtle">· NPI {provider?.npi}</span>
            </p>
          </div>
          <div>
            <p className="mb-1 font-medium">Custom panel</p>
            <ul className="space-y-1.5">
              {order.tests.map((t) => {
                const tt = L.test(t.testId)!;
                return (
                  <li key={t.id} className="flex items-center gap-3">
                    <span className="num w-12 text-subtle">{tt.cpt}</span>
                    <span className="flex-1">{tt.name}</span>
                    <Pill tone={TEST_STATUS_META[t.status].tone} dot={false}>{TEST_STATUS_META[t.status].label}</Pill>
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
            ["Practice", L.practice(order.practiceId)?.name],
            ["Practice location", L.practice(order.practiceId)?.locations.find((l) => l.id === order.practiceLocationId)?.name],
            ["Source", order.source === "portal" ? "Portal" : order.source === "fax" ? "Fax referral" : "Email referral"],
            ["Created by", `${order.createdBy} · ${fmtStamp(order.createdAt)}`],
            ["Submitted", order.submittedAt ? fmtStamp(order.submittedAt) : "—"],
            ["Results due", order.results?.dueDate ? fmtUS(order.results.dueDate) : "—"],
            ["Invoice", order.invoiceId ?? "Not invoiced"],
          ]}
        />
        {order.clinicalNote && (
          <div className="mt-4 text-[12.5px]">
            <p className="mb-1 font-medium">Order note</p>
            <p className="rounded-md bg-slate-50 px-3 py-2 text-muted">{order.clinicalNote}</p>
          </div>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function InsuranceTab({ order, editable }: { order: Order; editable: boolean }) {
  const data = useData();
  const L = useLookups();
  const p = L.patientOf(order);
  const total = order.tests.reduce((s, t) => s + t.insurance.amountOwed, 0);
  const [amount, setAmount] = React.useState((total / 100).toFixed(2));
  const [provider, setProvider] = React.useState(order.insuranceProvider ?? p?.insurance?.payer ?? "");
  const [payment, setPayment] = React.useState<"insurance" | "self_pay">(order.insurancePaymentType);
  const [testCode, setTestCode] = React.useState(order.testCode ?? "");
  const [verified, setVerified] = React.useState<string[]>(order.tests.filter((t) => t.insurance.result === "covered" || t.insurance.result === "self_pay").map((t) => t.id));
  const [tried, setTried] = React.useState(false);
  const errors = {
    amount: !/^\d+(\.\d{1,2})?$/.test(amount) ? "Enter an amount, e.g. 45.00" : null,
    provider: payment === "insurance" && !provider ? "Select the insurance provider." : null,
    testCode: payment === "self_pay" && !testCode.trim() ? "Enter the self-pay test code." : null,
  };
  const payers = Array.from(new Set([...(p?.insurance ? [p.insurance.payer] : []), ...PAYERS]));

  if (!editable) {
    return (
      <Section title="Insurance verification">
        <div className="mb-4 grid gap-4 text-[12.5px] sm:grid-cols-3">
          <div>
            <p className="text-subtle">Payment type</p>
            <p className="font-medium">{order.insurancePaymentType === "self_pay" ? "Self Pay" : "Insurance"}</p>
          </div>
          <div>
            <p className="text-subtle">Insurance provider</p>
            <p className="font-medium">{order.insuranceProvider ?? p?.insurance?.payer ?? "—"}</p>
          </div>
          <div>
            <p className="text-subtle">Patient owes</p>
            <p className="num font-medium">{formatCurrency(total)}</p>
          </div>
        </div>
        <Table>
          <THead>
            <TR>
              <TH>Test</TH>
              <TH>Prior authorization</TH>
              <TH>Status</TH>
              <TH>Verified</TH>
            </TR>
          </THead>
          <TBody>
            {order.tests.map((t) => (
              <TR key={t.id}>
                <TD>
                  <span className="num text-subtle">{L.test(t.testId)?.cpt}</span> {L.test(t.testId)?.name}
                </TD>
                <TD>{t.insurance.priorAuthNote}</TD>
                <TD>
                  <Pill tone={INSURANCE_META[t.insurance.result].tone}>{INSURANCE_META[t.insurance.result].label}</Pill>
                </TD>
                <TD className="text-[12px] text-subtle">{t.insurance.verifiedAt ? `${t.insurance.verifiedBy} · ${fmtStamp(t.insurance.verifiedAt)}` : "—"}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Section>
    );
  }

  return (
    <Section title="Insurance verification">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <Field label="Owning amount" error={tried ? errors.amount : null} hint="What the patient owes after insurance, for every test on the order.">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-subtle">$</span>
              <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} className="num pl-6" invalid={tried && !!errors.amount} />
            </div>
          </Field>
          <Field label="Insurance provider" error={tried ? errors.provider : null}>
            <Select value={provider} onValueChange={setProvider} disabled={payment === "self_pay"}>
              <SelectTrigger invalid={tried && !!errors.provider}>
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                {payers.map((x) => (
                  <SelectItem key={x} value={x}>
                    {x}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Payment type">
            <Select value={payment} onValueChange={(v) => setPayment(v as typeof payment)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="insurance">Insurance</SelectItem>
                <SelectItem value="self_pay">Self Pay</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {payment === "self_pay" && (
            <Field label="Test code" error={tried ? errors.testCode : null} hint="Self-pay price code agreed with the patient.">
              <Input value={testCode} onChange={(e) => setTestCode(e.target.value.toUpperCase())} invalid={tried && !!errors.testCode} placeholder="e.g. SP-VEST-01" />
            </Field>
          )}
          {p?.insurance && (
            <p className="rounded-md bg-slate-50 px-3 py-2 text-[12px] text-muted">
              On file: {p.insurance.payer} · Member <MaskedField value={p.insurance.memberId} kind="memberId" label="Member ID" entityId={order.id} /> · Group {p.insurance.groupNumber}
            </p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium">Assigned tests</p>
          <ul className="space-y-2">
            {order.tests.map((t) => {
              const tt = L.test(t.testId)!;
              return (
                <li key={t.id} className="rounded-md border border-hairline px-3 py-2.5">
                  <p className="text-[12.5px]">
                    <span className="num text-subtle">{tt.cpt}</span> {tt.name}
                  </p>
                  <p className="mb-1.5 text-[11.5px] text-subtle">Prior authorization: {t.insurance.priorAuthNote}</p>
                  <CheckRow label="I verify this test" checked={verified.includes(t.id)} onChange={(v) => setVerified(v ? [...verified, t.id] : verified.filter((x) => x !== t.id))} />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button
          onClick={() => {
            setTried(true);
            if (Object.values(errors).some(Boolean)) return;
            data.setInsuranceDetails(order.id, { provider, paymentType: payment, testCode, amountOwed: Math.round(parseFloat(amount) * 100), verifiedTestIds: verified });
            const all = verified.length === order.tests.length;
            toast.success(all ? "Insurance verified" : "Insurance saved", { description: all ? "Next: call the patient to confirm." : `${verified.length} of ${order.tests.length} tests verified.` });
          }}
        >
          Save
        </Button>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------------ */

const UPLOAD_KINDS: DocumentKind[] = ["demographics", "insurance_card", "hearing_test", "office_notes", "referral"];

function DocumentsTab({ order, onOpen }: { order: Order; onOpen: (d: OrderDocument) => void }) {
  const { role, def } = useAuth();
  const data = useData();
  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState<DocumentKind>("demographics");
  const canUpload = role === "clinic" || role === "operations";
  const kinds = Array.from(new Set(order.documents.map((d) => d.kind)));
  return (
    <>
      {canUpload && (
        <div className="flex justify-end">
          <Button onClick={() => setOpen(true)}>
            <Upload className="!size-3.5" /> Upload documents
          </Button>
        </div>
      )}
      {kinds.length === 0 && <Section title="Documents"><p className="text-[12.5px] text-subtle">No documents yet.</p></Section>}
      <div className="grid gap-4 md:grid-cols-2">
        {kinds.map((k) => (
          <Section key={k} title={DOC_LABEL[k]}>
            <ul className="space-y-1.5">
              {order.documents
                .filter((d) => d.kind === k)
                .map((d) => (
                  <li key={d.id} className="flex items-center gap-2 text-[12.5px]">
                    {d.locked ? <Lock className="size-3.5 text-subtle" aria-label="Locked" /> : <FileText className="size-3.5 text-primary" />}
                    <button type="button" onClick={() => onOpen(d)} className="min-w-0 flex-1 truncate text-left text-primary hover:underline">
                      {d.fileName}
                    </button>
                    <span className="hidden text-[11px] text-subtle sm:inline">{d.uploadedBy}</span>
                    <button type="button" onClick={() => onOpen(d)} aria-label={`Open ${d.fileName}`} className="text-subtle hover:text-primary">
                      <ExternalLink className="size-3.5" />
                    </button>
                    {canUpload && !d.locked && UPLOAD_KINDS.includes(d.kind) && (
                      <button
                        type="button"
                        aria-label={`Remove ${d.fileName}`}
                        onClick={() => {
                          data.removeOrderDocument(order.id, d.id);
                          toast.success("Document removed");
                        }}
                        className="text-subtle hover:text-accent"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          </Section>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Upload documents" footer={<Button variant="outline" onClick={() => setOpen(false)}>Done</Button>}>
          <div className="space-y-3">
            <Field label="Document type">
              <Select value={kind} onValueChange={(v) => setKind(v as DocumentKind)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UPLOAD_KINDS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {DOC_LABEL[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <FileDrop
              sampleName={`${DOC_LABEL[kind].replace(/\s/g, "_")}_${order.id}.pdf`}
              onFile={(f) => {
                data.addOrderDocument(order.id, { id: uid("doc"), kind, fileName: f.name, sizeKb: f.sizeKb, uploadedAt: demoNowStamp(), uploadedBy: def.persona.name });
                toast.success("Document uploaded", { description: f.name });
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ActivityTab({ order }: { order: Order }) {
  const data = useData();
  const { role } = useAuth();
  const events = data.audit.filter((e) => e.entityId === order.id);
  return (
    <div className="space-y-4">
      {(role === "operations" || role === "technician") && (
        <div className="grid gap-4 lg:grid-cols-2">
          <NoteCard order={order} kind="operation" />
          <NoteCard order={order} kind="technician" />
        </div>
      )}
      <Section title="Activity log">
        <ActivityFeed events={events} />
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function TestResultsDialog({ order, open, onOpenChange }: { order: Order; open: boolean; onOpenChange: (v: boolean) => void }) {
  const L = useLookups();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Test result" footer={<Button onClick={() => onOpenChange(false)}>Close</Button>}>
        <div className="space-y-4">
          {order.tests.map((t, i) => (
            <div key={t.id}>
              <p className="text-[13px] font-semibold">
                Test {i + 1}: {L.test(t.testId)?.name}
              </p>
              {t.resultFiles.length ? (
                <ul className="mt-1 space-y-1">
                  {t.resultFiles.map((f) => (
                    <li key={f.id} className="flex items-center gap-2 text-[12.5px]">
                      <FileText className="size-3.5 text-primary" />
                      <span className="flex-1 text-primary">{f.fileName}</span>
                      <button type="button" aria-label={`Open ${f.fileName}`} onClick={() => toast.info(f.fileName, { description: "Opened in a new tab (demo)." })} className="text-subtle hover:text-primary">
                        <ExternalLink className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[12px] text-subtle">{t.status === "declined" ? "Declined by patient" : "No files"}</p>
              )}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

