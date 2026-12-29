import { Badge } from "@/components/ui/badge";
import type { OrderSummary } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { statusDisplay, type Tone } from "@/lib/order-status";
import { Tooltip } from "@/components/ui/tooltip";

export function Pill({
  tone,
  children,
  className,
  dot = true,
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <Badge tone={tone} dot={dot} className={className}>
      {children}
    </Badge>
  );
}

const STATUS_HINT: Record<string, string> = {
  New: "Order received. Insurance is being verified and the requested slot is held.",
  "Insurance verified":
    "Insurance checked. Waiting for the patient call and technician assignment.",
  Confirmed: "Patient called and a technician is assigned.",
  "Test in-progress": "The technician has started the session.",
  "Pending result": "Results submitted. Waiting for the doctor's diagnosis.",
  "Report in-progress": "The doctor has started the diagnosis.",
  "Report due soon": "The report is not signed yet and its due date is near.",
  "Report overdue": "The report is not signed yet and is past its due date.",
  Closed: "Report delivered and invoiced.",
  Pending: "Waiting for missing information from the practice.",
  Drafted: "Saved as a draft. Not yet submitted.",
};

/** The status to show for an order, for the signed-in user. */
export function useStatusDisplay() {
  const { role, can } = useAuth();
  const showDueSoon =
    role === "doctor" || role === "operations" || can("report:sign_lab");
  return (order: OrderSummary) => statusDisplay(order, showDueSoon);
}

/** A visit that was booked before its day was closed. */
export function ClosedDayPill({ className }: { className?: string }) {
  return (
    <Tooltip content="This day was closed after the visit was booked. The visit still stands unless it is moved or canceled.">
      <Pill tone="amber" className={className}>
        Booked on a closed day
      </Pill>
    </Tooltip>
  );
}

export function OrderStatusPill({
  order,
  className,
}: {
  order: OrderSummary;
  className?: string;
}) {
  const s = useStatusDisplay()(order);
  const hint = STATUS_HINT[s.label];
  const pill = (
    <Pill tone={s.tone} className={className}>
      {s.label}
    </Pill>
  );
  return hint ? <Tooltip content={hint}>{pill}</Tooltip> : pill;
}
