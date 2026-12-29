"use client";
import { RouteLink } from "@/context/Router";

import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function ChartCard({
  title,
  to,
  kpi,
  kpiLabel,
  children,
  className,
}: {
  title: string;
  to?: string;
  kpi?: React.ReactNode;
  kpiLabel?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-md border border-hairline bg-surface p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-[12.5px] font-semibold text-ink">{title}</h3>
        {to ? (
          <RouteLink
            to={`${to}`}
            className="text-ink hover:text-primary"
            aria-label={`Open ${title}`}
          >
            <ChevronRight className="size-4" />
          </RouteLink>
        ) : (
          <ChevronRight className="size-4 text-slate-300" aria-hidden />
        )}
      </div>
      {kpi !== undefined && (
        <div className="mt-3 text-center">
          <p className="num text-[17px] font-semibold text-ink">{kpi}</p>
          {kpiLabel && <p className="text-[11.5px] text-muted">{kpiLabel}</p>}
        </div>
      )}
      <div className="mt-3 flex-1">{children}</div>
    </section>
  );
}

export function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="pt-2 text-[17px] font-semibold text-ink">{children}</h2>
  );
}
