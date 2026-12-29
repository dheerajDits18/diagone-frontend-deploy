import { RouteLink } from "@/context/Router";
import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  to?: string;
}

/**
 * Page heading in the Clinova style, on the canvas rather than in a strip:
 * breadcrumbs, a large display title with status and actions, and an optional tab row underneath.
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
    <div
      className={cn(
        "px-4 pt-5 md:px-7 md:pt-6",
        tabs ? "pb-0" : "pb-1",
        className,
      )}
    >
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="min-w-0">
          {crumbs && crumbs.length > 0 && (
            <nav
              aria-label="Breadcrumb"
              className="mb-1 flex flex-wrap items-center gap-1.5 text-[13px] text-subtle"
            >
              {crumbs.map((c, i) => (
                <React.Fragment key={i}>
                  {i > 0 && (
                    <ChevronRight className="size-3.5 opacity-60" aria-hidden />
                  )}
                  {c.to ? (
                    <RouteLink
                      to={`${c.to}`}
                      className="text-subtle hover:text-primary-text"
                    >
                      {c.label}
                    </RouteLink>
                  ) : (
                    <span className="text-muted">{c.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          )}
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-[1.4rem] font-bold leading-tight text-ink md:text-[1.75rem]">
              {title}
            </h1>
            {meta}
            {tools && (
              <div className="flex items-center gap-1 border-l border-hairline pl-2.5">
                {tools}
              </div>
            )}
          </div>
        </div>
        {actions && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {tabs && <div className="mt-4 border-b border-hairline">{tabs}</div>}
    </div>
  );
}

/** Standard page body padding under a header. */
export function PageBody({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-5 p-4 md:px-7 md:pb-7 md:pt-5", className)}>
      {children}
    </div>
  );
}
