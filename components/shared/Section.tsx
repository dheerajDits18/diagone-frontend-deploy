import * as React from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** White card with a title row and an optional Edit button, as used on detail pages. */
export function Section({
  title,
  onEdit,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: React.ReactNode;
  onEdit?: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-md border border-hairline bg-surface", className)}>
      <div className="flex flex-wrap items-center gap-2 px-5 pt-4">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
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
export function Banner({ tone = "info", title, children, actions, icon }: { tone?: "info" | "warning" | "danger" | "success"; title: string; children?: React.ReactNode; actions?: React.ReactNode; icon?: React.ReactNode }) {
  const styles = {
    info: "border-sky-200 bg-[#e6f6fb] text-ink",
    warning: "border-amber-200 bg-[#fdf0d5] text-ink",
    danger: "border-rose-200 bg-rose-50 text-ink",
    success: "border-emerald-200 bg-emerald-50 text-ink",
  }[tone];
  return (
    <div className={cn("rounded-md border px-4 py-3", styles)} role={tone === "danger" || tone === "warning" ? "alert" : "status"}>
      <div className="flex items-start gap-2">
        {icon}
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold">{title}</p>
          {children && <div className="mt-0.5 text-[12px] text-muted">{children}</div>}
          {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
    </div>
  );
}
