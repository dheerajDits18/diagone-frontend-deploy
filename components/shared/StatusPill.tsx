import { Badge } from "@/components/ui/badge";
import type { Order } from "@/types/domain";
import { statusDisplay, type Tone } from "@/lib/selectors";
import { Tooltip } from "@/components/ui/tooltip";

export function Pill({ tone, children, className, dot = true }: { tone: Tone; children: React.ReactNode; className?: string; dot?: boolean }) {
  return (
    <Badge tone={tone} dot={dot} className={className}>
      {children}
    </Badge>
  );
}

const STATUS_HINT: Record<string, string> = {
  "New": "Order received. Insurance is being verified and the requested slot is held.",
  "Insurance verified": "Insurance checked. Waiting for the patient call and technician assignment.",
  "Confirmed": "Patient called and a technician is assigned.",
  "Test in-progress": "The technician has started the session.",
  "Pending result": "Results submitted. Waiting for the doctor's diagnosis.",
  "Report in-progress": "The doctor has started the diagnosis.",
  "Report over due": "The diagnosis is past its due date.",
  "Closed": "Report delivered and invoiced.",
  "Pending": "Waiting for missing information from the practice.",
  "Drafted": "Saved as a draft. Not yet submitted.",
};

export function OrderStatusPill({ order, className }: { order: Order; className?: string }) {
  const s = statusDisplay(order);
  const hint = STATUS_HINT[s.label];
  const pill = (
    <Pill tone={s.tone} className={className}>
      {s.label}
    </Pill>
  );
  return hint ? <Tooltip content={hint}>{pill}</Tooltip> : pill;
}
