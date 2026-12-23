import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * What a list or panel shows when there is nothing to list. Say what is missing, why, and what to do.
 * `compact` fits inside a card or side panel; the default fills a page-sized area.
 */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  secondaryAction,
  compact,
  tone = "neutral",
  className,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  compact?: boolean;
  tone?: "neutral" | "success" | "warning";
  className?: string;
}) {
  const palette = tone === "success" ? "bg-emerald-50 text-emerald-600 ring-emerald-100" : tone === "warning" ? "bg-amber-50 text-amber-600 ring-amber-100" : "bg-primary-soft text-primary ring-primary-ring/40";
  return (
    <div className={cn("animate-rise-in flex flex-col items-center justify-center gap-2 px-6 text-center", compact ? "py-8" : "py-14", className)}>
      <div className={cn("mb-1 grid place-items-center rounded-full ring-8", palette, compact ? "size-10" : "size-14")}>
        <Icon className={cn("animate-float-soft", compact ? "size-5" : "size-6")} aria-hidden />
      </div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {body && <p className="max-w-sm text-[13px] leading-relaxed text-muted">{body}</p>}
      {(action || secondaryAction) && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
