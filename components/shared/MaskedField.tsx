"use client";

import * as React from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type PhiKind =
  "dob" | "phone" | "email" | "memberId" | "mrn" | "address";

const CONTACT_KINDS: PhiKind[] = ["phone", "email", "address"];

function mask(value: string, kind: PhiKind): string {
  if (!value) return "—";
  switch (kind) {
    case "dob":
      return `••/••/${value.slice(-4)}`;
    case "phone":
      return `(•••) •••-${value.slice(-4)}`;
    case "email": {
      const [u, d] = value.split("@");
      return `${u[0]}•••@${d ?? ""}`;
    }
    case "memberId":
    case "mrn":
      return `${"•".repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
    case "address":
      return "•••• (hidden)";
  }
}

const REMASK_AFTER_MS = 30_000;

/**
 * Protected Health Information field. Masked on screen by default; authorised roles can
 * click to reveal it, and it masks again after 30 s. Unauthorised roles see a locked
 * placeholder. The API decides what each role receives; a reveal is not audited, because
 * the API has no route to record one.
 */
export function MaskedField({
  value,
  kind,
  label,
  className,
}: {
  value: string;
  kind: PhiKind;
  label: string;
  className?: string;
}) {
  const { can, def } = useAuth();
  const [revealed, setRevealed] = React.useState(false);

  const authorised =
    can("phi:reveal") &&
    (!CONTACT_KINDS.includes(kind) || can("phi:view_contact"));

  React.useEffect(() => {
    if (!revealed) return;
    const t = window.setTimeout(() => setRevealed(false), REMASK_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [revealed]);

  if (!authorised) {
    return (
      <Tooltip
        content={`${def.shortLabel} role is not permitted to view ${label.toLowerCase()}.`}
      >
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md bg-surface-2 px-1.5 py-0.5 text-xs font-medium text-subtle",
            className,
          )}
        >
          <Lock className="size-3" aria-hidden />
          Restricted
        </span>
      </Tooltip>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span className="num">{revealed ? value || "—" : mask(value, kind)}</span>
      <Tooltip content={revealed ? "Hide" : `Reveal ${label.toLowerCase()}`}>
        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          className="rounded p-0.5 text-subtle transition hover:bg-surface-2 hover:text-primary"
          aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
        >
          {revealed ? (
            <EyeOff className="size-3.5" />
          ) : (
            <Eye className="size-3.5" />
          )}
        </button>
      </Tooltip>
    </span>
  );
}

/** Locked placeholder for data the current role may never see. */
export function Restricted({ label }: { label: string }) {
  const { def } = useAuth();
  return (
    <Tooltip
      content={`${def.shortLabel} role is not permitted to view ${label.toLowerCase()}.`}
    >
      <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-2 px-1.5 py-0.5 text-xs font-medium text-subtle">
        <Lock className="size-3" aria-hidden />
        Restricted
      </span>
    </Tooltip>
  );
}
