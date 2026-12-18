import { RouteLink } from "@/context/Router";
import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  to?: string;
}

/**
 * White page header strip: breadcrumbs, title row with status and actions,
 * and an optional tab row underneath.
 */
export function PageHeader({
  title,
  crumbs,
  meta,
  tools,
  actions,
  tabs,
  className,
}: {
  title: React.ReactNode;
  crumbs?: Crumb[];
  meta?: React.ReactNode;
  tools?: React.ReactNode;
  actions?: React.ReactNode;
  tabs?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("border-b border-hairline bg-surface px-4 md:px-5", tabs ? "pt-2.5" : "py-3", className)}>
      {crumbs && crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap items-center gap-1 text-[11px]">
          {crumbs.map((c, i) => (
            <React.Fragment key={i}>
              {i > 0 && <ChevronRight className="size-3 text-subtle" aria-hidden />}
              {c.to ? (
                <RouteLink to={`${c.to}`} className="text-primary hover:underline">
                  {c.label}
                </RouteLink>
              ) : (
                <span className="text-subtle">{c.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h1 className="text-base font-semibold text-ink md:text-[17px]">{title}</h1>
          {meta}
          {tools && <div className="flex items-center gap-1 border-l border-hairline pl-2.5">{tools}</div>}
        </div>
        {tabs && <div className="order-last w-full md:order-none md:mx-auto md:w-auto">{tabs}</div>}
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Standard page body padding under a header. */
export function PageBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("space-y-4 p-4 md:p-5", className)}>{children}</div>;
}
