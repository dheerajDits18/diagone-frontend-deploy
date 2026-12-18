"use client";
import { navigateTo } from "@/context/Router";


import * as React from "react";
import { toast } from "sonner";
import type { ISODate, Order } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { Field, NoteEditor } from "@/components/shared/Form";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { backgroundBookings, technicianLeave, technicians } from "@/mockData";
import { useLookups } from "@/lib/lookups";
import { patientName } from "@/lib/selectors";
import { buildOccupancy, eligibleTechnicians, freeTechnicians, TIME_WINDOWS, windowCapacity } from "@/lib/scheduling";
import { addBusinessDays, DEMO_TODAY, fmtDate, fmtTime, nextBusinessDays } from "@/lib/dates";
import { cn, uid } from "@/lib/utils";

/** Business days with open windows for an order's tests at its location. */
export function useOpenWindows(order: Order, testIds: string[], startOffset = 1) {
  const data = useData();
  return React.useMemo(() => {
    const occ = buildOccupancy(data.orders, backgroundBookings, order.id);
    const days = nextBusinessDays(addBusinessDays(DEMO_TODAY, startOffset), 25);
    return days
      .map((d) => {
        const techs = eligibleTechnicians(technicians, order.diagoneLocationId, testIds, technicianLeave, d);
        return { date: d, windows: TIME_WINDOWS.map((w) => ({ w, cap: windowCapacity(occ, techs, order.diagoneLocationId, d, w.id) })) };
      })
      .filter((d) => d.windows.some((w) => w.cap > 0));
  }, [data.orders, order.id, order.diagoneLocationId, testIds, startOffset]);
}

function SlotPicker({ order, testIds, date, setDate, windowId, setWindowId }: { order: Order; testIds: string[]; date: string; setDate: (d: ISODate) => void; windowId: string; setWindowId: (v: string) => void }) {
  const days = useOpenWindows(order, testIds);
  const day = days.find((d) => d.date === date);
  return (
    <div className="space-y-3">
      <Field label="Date">
        <div className="flex flex-wrap gap-1.5">
          {days.slice(0, 12).map((d) => (
            <button
              key={d.date}
              type="button"
              onClick={() => {
                setDate(d.date);
                setWindowId("");
              }}
              className={cn("num rounded-md border px-2.5 py-1.5 text-[12px]", date === d.date ? "border-primary bg-primary-soft font-semibold text-primary" : "border-hairline hover:border-primary")}
            >
              {fmtDate(d.date)}
            </button>
          ))}
        </div>
      </Field>
      {day && (
        <Field label="Time">
          <div className="grid grid-cols-2 gap-1.5">
            {day.windows.map(({ w, cap }) => (
              <button
                key={w.id}
                type="button"
                disabled={cap === 0}
                onClick={() => setWindowId(w.id)}
                className={cn("num flex justify-between rounded-md border px-2.5 py-1.5 text-[12px]", windowId === w.id ? "border-primary bg-primary-soft font-semibold text-primary" : "border-hairline hover:border-primary", cap === 0 && "cursor-not-allowed text-slate-400 line-through")}
              >
                {fmtTime(w.start)} – {fmtTime(w.end)}
                <span className="text-[11px] font-normal text-subtle">{cap === 0 ? "Full" : `${cap} open`}</span>
              </button>
            ))}
          </div>
        </Field>
      )}
    </div>
  );
}

export function RescheduleDialog({ order, open, onOpenChange, mode = "move" }: { order: Order; open: boolean; onOpenChange: (v: boolean) => void; mode?: "move" | "follow_up" | "book" }) {
  const data = useData();
  const declined = order.tests.filter((t) => t.status === "declined").map((t) => t.testId);
  const testIds = mode === "follow_up" ? declined : order.tests.map((t) => t.testId);
  const [date, setDate] = React.useState("");
  const [windowId, setWindowId] = React.useState("");
  const title = mode === "follow_up" ? "Book another appointment" : mode === "book" ? "Book appointment" : "Reschedule appointment";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={title}
        description={mode === "follow_up" ? "A new order is created for the declined tests with the same patient and provider." : "Changing the window recalculates the insurance hold and asks the patient to confirm again."}
        className="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={!date || !windowId}
              onClick={() => {
                if (mode === "follow_up") {
                  const id = data.nextOrderId();
                  data.submitPortalOrder({
                    ...order,
                    id,
                    status: "draft",
                    createdAt: `${DEMO_TODAY}T09:30:00`,
                    tests: order.tests.filter((t) => t.status === "declined").map((t) => ({ id: uid("ot"), testId: t.testId, status: "pending", notes: "", insurance: { ...t.insurance, result: "checking", verifiedAt: undefined, verifiedBy: undefined }, resultFiles: [] })),
                    appointment: { id: uid("ap"), date, windowId, status: "requested" },
                    appointmentHistory: [],
                    notes: [],
                    documents: order.documents.filter((d) => ["demographics", "insurance_card"].includes(d.kind)),
                    results: undefined,
                    report: undefined,
                    invoiceId: undefined,
                    patientCallConfirmed: false,
                    medicalHistoryDraft: undefined,
                    historySignatures: undefined,
                    testingSignatures: undefined,
                  });
                  data.skipUndoneTests(order.id);
                  toast.success("Follow-up appointment requested", { description: `${id} created for the declined tests.` });
                  onOpenChange(false);
                  navigateTo(`order-${id}`);
                  return;
                }
                data.moveWindow(order.id, date, windowId);
                toast.success(mode === "book" ? "Appointment booked" : "Appointment moved", { description: `${fmtDate(date)} at ${fmtTime(TIME_WINDOWS.find((w) => w.id === windowId)!.start)}. Insurance hold recalculated.` });
                onOpenChange(false);
              }}
            >
              {mode === "move" ? "Reschedule" : "Book"}
            </Button>
          </>
        }
      >
        <SlotPicker order={order} testIds={testIds} date={date} setDate={(d) => setDate(d)} windowId={windowId} setWindowId={setWindowId} />
      </DialogContent>
    </Dialog>
  );
}

export const CANCEL_REASONS = ["Patient request", "Insurance denied and patient declined self-pay", "Duplicate order", "Referral withdrawn by provider", "Patient unreachable"];

export function CancelDialog({ order, open, onOpenChange }: { order: Order; open: boolean; onOpenChange: (v: boolean) => void }) {
  const data = useData();
  const [reason, setReason] = React.useState(CANCEL_REASONS[0]);
  const [note, setNote] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Cancel appointment"
        description="The held window is released and the practice is notified."
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Keep appointment
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                data.cancelOrder(order.id, note.trim() ? `${reason}. ${note.trim()}` : reason);
                toast.success("Appointment cancelled", { description: order.id });
                onOpenChange(false);
              }}
            >
              Cancel appointment
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Reason">
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CANCEL_REASONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Note" optional>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const TEMPLATES: Record<string, (o: Order, when: string, where: string) => string> = {
  "Appointment confirmation": (_o, when, where) => `Hi, this is Diagone confirming your balance testing appointment on ${when} at ${where}. Reply YES to confirm or call (512) 555-0140 to change it.`,
  "Preparation instructions": () => "Please avoid caffeine, alcohol and nicotine for 24 hours before your test, and wear comfortable clothes. Bring your ID and insurance card.",
  "Missing insurance": () => "We need a copy of your insurance card before your appointment. Please reply with a photo of the front and back.",
  Custom: () => "",
};

export function MessagePatientDialog({ order, open, onOpenChange }: { order: Order; open: boolean; onOpenChange: (v: boolean) => void }) {
  const data = useData();
  const L = useLookups();
  const p = L.patientOf(order);
  const when = order.appointment ? `${fmtDate(order.appointment.date)} at ${fmtTime(TIME_WINDOWS.find((w) => w.id === order.appointment!.windowId)!.start)}` : "your appointment";
  const where = L.location(order.diagoneLocationId)?.name ?? "Diagone";
  const [channel, setChannel] = React.useState("sms");
  const [template, setTemplate] = React.useState("Appointment confirmation");
  const [body, setBody] = React.useState(TEMPLATES["Appointment confirmation"](order, when, where));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Message patient"
        description={`To ${patientName(p)}. Messages are logged on the order.`}
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={!body.trim()}
              onClick={() => {
                data.startThread(`${order.id} · ${template}`, patientName(p), "patient", body.trim(), order.id);
                toast.success("Message sent", { description: `${channel === "sms" ? "Text" : "Email"} to ${patientName(p)}.` });
                onOpenChange(false);
              }}
            >
              Send
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Channel">
              <Select value={channel} onValueChange={setChannel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sms">Text message</SelectItem>
                  <SelectItem value="email" disabled={!p?.email}>
                    Email
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Template">
              <Select
                value={template}
                onValueChange={(v) => {
                  setTemplate(v);
                  setBody(TEMPLATES[v](order, when, where));
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(TEMPLATES).map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Message">
            <NoteEditor value={body} onChange={setBody} placeholder="Write a message" />
          </Field>
          {channel === "sms" && body.length > 300 && <Banner tone="warning" title="Long text">Messages over 300 characters are split into several texts.</Banner>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Eligible, free technicians for the order's booked window. */
export function useAssignableTechs(order: Order) {
  const data = useData();
  return React.useMemo(() => {
    if (!order.appointment) return [];
    const occ = buildOccupancy(data.orders, backgroundBookings, order.id);
    const techs = eligibleTechnicians(technicians, order.diagoneLocationId, order.tests.map((t) => t.testId), technicianLeave, order.appointment.date);
    return freeTechnicians(occ, techs, order.appointment.date, order.appointment.windowId);
  }, [data.orders, order]);
}
