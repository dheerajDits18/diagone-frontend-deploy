import * as React from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** White card with a title row and an optional Edit button, as used on detail pages. */
export function Section({
  id,
  title,
  onEdit,
  actions,
  children,
  className,
  bodyClassName,
}: {
  /** For a link to this section: it can then take the focus. */
  id?: string;
  title: React.ReactNode;
  onEdit?: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      className={cn(
        "rounded-card border border-line-soft bg-surface shadow-card",
        id && "scroll-mt-20 focus:outline-2 focus:outline-primary",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2 px-5 pt-[1.1rem]">
        <h2 className="font-sans text-base font-semibold tracking-[-0.005em] text-ink">
          {title}
        </h2>
        <div className="ml-auto flex items-center gap-2">
          {actions}
          {onEdit && (
            <Button size="sm" variant="outline-primary" onClick={onEdit}>
              <Pencil className="!size-3" /> Edit
            </Button>
          )}
        </div>
      </div>
      <div className={cn("px-5 pb-5 pt-3", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Coloured info/warning banner with optional actions. */
export function Banner({
  tone = "info",
  title,
  children,
  actions,
  icon,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  const styles = {
    info: "border-info/20 bg-info-soft text-ink [&_svg]:text-info-text",
    warning: "border-warn/25 bg-warn-soft text-ink [&_svg]:text-warn-text",
    danger: "border-danger/20 bg-danger-soft text-ink [&_svg]:text-danger-text",
    success: "border-ok/20 bg-ok-soft text-ink [&_svg]:text-ok-text",
  }[tone];
  return (
    <div
      className={cn("rounded-[14px] border px-4 py-3", styles)}
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
    >
      <div className="flex items-start gap-2">
        {icon}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold">{title}</p>
          {children && (
            <div className="mt-0.5 text-[12.5px] text-muted">{children}</div>
          )}
          {actions && (
            <div className="mt-2 flex flex-wrap gap-2">{actions}</div>
          )}
        </div>
      </div>
    </div>
  );
}
