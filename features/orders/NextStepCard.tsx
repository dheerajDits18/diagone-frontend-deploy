"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Hourglass,
} from "lucide-react";
import { toast } from "sonner";
import type { NextStep, StepAction } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { navigateTo } from "@/context/Router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { openCorrection } from "@/lib/corrections";
import { fmtStamp, fmtStampIn } from "@/lib/dates";
import { documentUrl, orderApi } from "@/lib/orders-api";
import { screenOf, takeRequestedAction } from "@/lib/next-step";
import { cn } from "@/lib/utils";

interface Props {
  order: ApiOrder;
  onChanged: (order: ApiOrder) => void;
  onInsurance: () => void;
  onAssign: () => void;
  onMove: () => void;
  onMoveToToday: () => void;
  onPreparation: () => void;
  onHearingTest: () => void;
  onCancel: () => void;
}

/**
 * The order's warnings and its one next step, at the top of its page (NS1 to NS14). The API decides the step, who does it
 * and which buttons this person gets. This card only says where each button goes.
 */
export function NextStepCard(props: Props) {
  const step = props.order.nextStep;
  return step ? <StepCard {...props} step={step} /> : null;
}

function StepCard(props: Props & { step: NextStep }) {
  const { order, onChanged, step } = props;
  const { can } = useAuth();
  const [busy, setBusy] = React.useState(false);
  const [noShowOpen, setNoShowOpen] = React.useState(false);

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
  const toScreen = (action: StepAction) => () =>
    navigateTo(screenOf(action, order.id)!);
  const run: Record<StepAction, () => void> = {
    edit_order: toScreen("edit_order"),
    verify_insurance: props.onInsurance,
    switch_to_self_pay: () =>
      void save(
        () => orderApi.switchToSelfPay(order.id),
        "Switched to self-pay",
      ),
    move_visit: props.onMove,
    move_to_today: props.onMoveToToday,
    mark_preparation_given: props.onPreparation,
    upload_hearing_test: props.onHearingTest,
    cancel_order: props.onCancel,
    record_call: () =>
      void save(
        () => orderApi.setCallConfirmed(order.id, true),
        "Call recorded",
      ),
    assign_technician: props.onAssign,
    start_visit: toScreen("start_visit"),
    record_no_show: () => setNoShowOpen(true),
    record_results: toScreen("record_results"),
    correct_results: toScreen("correct_results"),
    write_report: toScreen("write_report"),
    add_diagnosis: toScreen("add_diagnosis"),
    view_report: () =>
      isSigner
        ? navigateTo(`diagnosis-${order.id}`)
        : window.open(documentUrl(order.id, pdf!.id), "_blank", "noopener"),
  };
  const actions = step.actions.filter(
    (a) => a.key !== "view_report" || isSigner || pdf,
  );
  const isWaiting = !step.isYours;
  // Someone pressed a button in a list or on the schedule: open its dialog here.
  const openRequested = React.useEffectEvent(() => {
    const action = takeRequestedAction(order.id);
    const isOffered = [step, ...(order.warnings ?? [])].some((x) =>
      x.actions.some((a) => a.key === action),
    );
    if (action && isOffered) run[action]();
  });
  React.useEffect(() => openRequested(), []);
  const Icon = !step.who ? CheckCircle2 : isWaiting ? Hourglass : ArrowRight;

  return (
    <section
      aria-labelledby="next-step"
      className="rounded-md border border-sky-200 bg-[#e6f6fb] px-5 py-4"
    >
      <Warnings
        order={order}
        offered={actions.map((a) => a.key)}
        busy={busy}
        run={run}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Icon className="size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="next-step" className="text-[15px] font-semibold text-ink">
            <span className="font-normal text-muted">Next step: </span>
            {step.title}
          </h2>
          {step.who && (
            <p className="mt-0.5 text-[12.5px] text-muted">
              {isWaiting ? "Waiting for: " : "Who: "}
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
                    : i === 0 && !isWaiting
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

/**
 * What is wrong now, above the next step (NS8). The API decides which warnings this person gets and
 * their buttons. A button the next step already has is not shown twice.
 */
function Warnings({
  order,
  offered,
  busy,
  run,
}: {
  order: ApiOrder;
  offered: StepAction[];
  busy: boolean;
  run: Record<StepAction, () => void>;
}) {
  if (!order.warnings?.length) return null;
  return (
    <ul aria-label="Warnings" className="mb-3 space-y-2">
      {order.warnings.map((w) => (
        <li
          key={w.code}
          className={cn(
            "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border px-3 py-2 text-[13px] font-medium",
            w.code === "report_late"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-amber-200 bg-amber-50 text-amber-900",
          )}
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 basis-56">{w.title}</span>
          {w.actions
            .filter((a) => !offered.includes(a.key))
            .map((a) => (
              <Button
                key={a.key}
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={run[a.key]}
              >
                {a.label}
              </Button>
            ))}
        </li>
      ))}
    </ul>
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
