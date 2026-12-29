"use client";

import { AlertTriangle } from "lucide-react";
import type { NextStep, OrderWarning } from "@/types/domain";
import { navigateTo } from "@/context/Router";
import { requestAction } from "@/lib/next-step";
import { cn } from "@/lib/utils";

const tone = (w: OrderWarning) =>
  w.code === "report_late" ? "text-rose-700" : "text-amber-800";

/**
 * An order's warnings and next step in a row of a list or of the schedule (NS12). The API sends both. A
 * warning's button opens the screen, or the dialog on the order's page, that fixes it.
 */
export function NextStepSummary({
  orderId,
  nextStep,
  warnings = [],
}: {
  orderId: string;
  nextStep?: NextStep;
  warnings?: OrderWarning[];
}) {
  return (
    <div className="space-y-1 text-[12px] leading-snug">
      {warnings.map((w) => (
        <div key={w.code} className={cn("flex gap-1.5", tone(w))}>
          <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
          <div>
            <span className="font-medium">{w.title}</span>
            {w.actions.length > 0 && (
              <span className="mt-0.5 flex flex-wrap gap-x-3">
                {w.actions.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    className="py-0.5 font-semibold text-primary underline-offset-2 hover:underline"
                    onClick={(e) => {
                      // The row itself opens the order.
                      e.stopPropagation();
                      navigateTo(requestAction(a.key, orderId));
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </span>
            )}
          </div>
        </div>
      ))}
      {nextStep && (
        <p className={nextStep.isYours ? "text-ink" : "text-subtle"}>
          <span className={cn(nextStep.isYours && "font-medium")}>
            {nextStep.title}
          </span>
          {nextStep.who && (
            <span className="block text-[11px] text-subtle">
              {nextStep.isYours ? "Who: " : "Waiting for: "}
              {nextStep.who}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

/** Where there is no room for words. The visit's tooltip and its order say the rest. */
export function WarningMark({ warnings }: { warnings: OrderWarning[] }) {
  if (!warnings.length) return null;
  return (
    <AlertTriangle
      className={cn("size-3.5 shrink-0", tone(warnings[0]))}
      role="img"
      aria-label={`Warning: ${warnings.map((w) => w.title).join(". ")}`}
    />
  );
}
