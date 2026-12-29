import { ShieldCheck } from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Marks a sensitive record or edit whose changes are written to the audit trail. */
export function AuditBadge({ label = "Audited", detail, className }: { label?: string; detail?: string; className?: string }) {
  return (
    <Tooltip content={detail ?? "Every change here is recorded in the audit log with user, time and device."}>
      <span className={cn("inline-flex items-center gap-1 rounded-full border border-info/25 bg-info-soft px-2 py-0.5 text-[11px] font-medium text-info-text", className)}>
        <ShieldCheck className="size-3" aria-hidden />
        {label}
      </span>
    </Tooltip>
  );
}
