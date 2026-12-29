"use client";

import * as React from "react";
import { ArrowRight, CheckCircle2, Hourglass } from "lucide-react";
import { toast } from "sonner";
import type { StepAction } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { navigateTo } from "@/context/Router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { openCorrection } from "@/lib/corrections";
import { fmtStamp, fmtStampIn } from "@/lib/dates";
import { documentUrl, orderApi } from "@/lib/orders-api";

interface Props {
  order: ApiOrder;
  onChanged: (order: ApiOrder) => void;
  onInsurance: () => void;
  onAssign: () => void;
  onMove: () => void;
  onCancel: () => void;
}

/**
 * The order's one next step, at the top of its page (NS1 to NS5). The API decides the step, who does it
 * and which buttons this person gets. This card only says where each button goes.
 */
export function NextStepCard(props: Props) {
  const { order, onChanged } = props;
  const { can } = useAuth();
  const [busy, setBusy] = React.useState(false);
  const [noShowOpen, setNoShowOpen] = React.useState(false);
  const step = order.nextStep;
  if (!step) return null;

  // One action at a time: the buttons are disabled while a call is running.
  const save = async (work: () => Promise<ApiOrder>, done: string) => {
    if (busy) return;
    setBusy(true);
    try {
      onChanged(await work());
      toast.success(done);
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
      setNoShowOpen(false);
    }
  };

  // The signer reads the report on its own screen; everyone else opens the signed PDF.
  const isSigner = can(
    order.reportSigner === "lab_specialist"
      ? "report:sign_lab"
      : "report:diagnose",
  );
  const pdf = order.documents.find((d) => d.kind === "final_report");
  const toReport = () => navigateTo(`diagnosis-${order.id}`);
  const toTesting = () => navigateTo(`test-${order.id}`);
  const run: Record<StepAction, () => void> = {
    edit_order: () => navigateTo(`new-order-${order.id}`),
    verify_insurance: props.onInsurance,
    switch_to_self_pay: () =>
      void save(
        () => orderApi.switchToSelfPay(order.id),
        "Switched to self-pay",
      ),
    move_visit: props.onMove,
    cancel_order: props.onCancel,
    record_call: () =>
      void save(
        () => orderApi.setCallConfirmed(order.id, true),
        "Call recorded",
      ),
    assign_technician: props.onAssign,
    start_visit: toTesting,
    record_no_show: () => setNoShowOpen(true),
    record_results: toTesting,
    correct_results: toTesting,
    write_report: toReport,
    add_diagnosis: toReport,
    view_report: () =>
      isSigner
        ? toReport()
        : window.open(documentUrl(order.id, pdf!.id), "_blank", "noopener"),
  };
  const actions = step.actions.filter(
    (a) => a.key !== "view_report" || isSigner || pdf,
  );
  const Icon = !step.who
    ? CheckCircle2
    : actions.length
      ? ArrowRight
      : Hourglass;

  return (
    <section
      aria-labelledby="next-step"
      className="rounded-md border border-sky-200 bg-[#e6f6fb] px-5 py-4"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Icon className="size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="next-step" className="text-[15px] font-semibold text-ink">
            <span className="font-normal text-muted">Next step: </span>
            {step.title}
          </h2>
          {step.who && (
            <p className="mt-0.5 text-[12.5px] text-muted">
              {actions.length ? "Who: " : "Waiting for: "}
              <span className="font-medium text-ink">{step.who}</span>
            </p>
          )}
          <StepDetails order={order} />
        </div>
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((a, i) => (
              <Button
                key={a.key}
                disabled={busy}
                variant={
                  a.key === "cancel_order"
                    ? "destructive-outline"
                    : i === 0
                      ? "default"
                      : "outline"
                }
                onClick={run[a.key]}
              >
                {a.label}
              </Button>
            ))}
          </div>
        )}
      </div>
      <Dialog
        open={noShowOpen}
        onOpenChange={(open) => !busy && setNoShowOpen(open)}
      >
        <DialogContent
          title="Record a no-show"
          description="Only if the patient did not come. Operations will move the visit or cancel the order."
          footer={
            <>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setNoShowOpen(false)}
              >
                Go back
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() =>
                  save(() => orderApi.noShow(order.id), "No-show recorded")
                }
              >
                Record no-show
              </Button>
            </>
          }
        >
          <p className="text-[13px]">
            Did the patient miss the visit for order {order.orderNumber}?
          </p>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Facts from the order that help with the step: its deadlines, or the reason someone gave. */
function StepDetails({ order }: { order: ApiOrder }) {
  const L = useCatalog();
  // Deadlines are at 5:00 PM at the location, so they are shown in its time zone.
  const at = (time: string) =>
    fmtStampIn(time, L.location(order.diagoneLocationId)?.timeZone);
  const { hold } = order;
  const correction = openCorrection(order);
  const lines: string[] = [];
  switch (order.nextStep?.code) {
    case "submit_order":
      lines.push("No time is held until the order is submitted.");
      break;
    case "add_information":
      if (order.missingInfo) lines.push(order.missingInfo);
      break;
    case "verify_insurance":
      if (hold) lines.push(`Verify by ${at(hold.verifyBy)}.`);
      break;
    case "decide_insurance":
      if (hold) lines.push(`Decide by ${at(hold.decisionDeadline)}.`);
      break;
    case "call_patient":
      lines.push("Record the call only once it has happened.");
      break;
  }
  if (
    hold?.status === "active" &&
    ["new", "insurance_verified"].includes(order.status)
  )
    lines.push(`If not confirmed, the time is released ${at(hold.releaseAt)}.`);
  if (order.status === "cancelled")
    lines.push(`Order cancelled. ${order.cancelReason ?? ""}`.trim());
  if (correction)
    lines.push(
      `Sent back by ${correction.sentBackBy} on ${fmtStamp(correction.sentBackAt)}: ${correction.reason}`,
    );
  if (!lines.length) return null;
  return (
    <p className="mt-1 whitespace-pre-line text-[12.5px] text-muted">
      {lines.join(" ")}
    </p>
  );
}
