"use client";
import { RouteLink } from "@/context/Router";

import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ChartStat {
  label: React.ReactNode;
  value: React.ReactNode;
}

/** Clinova section card: title and subtitle, optional link arrow, small stat tiles, then the chart. */
export function ChartCard({
  title,
  subtitle,
  to,
  kpi,
  kpiLabel,
  stats,
  children,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  to?: string;
  /** One stat tile: the value and its label. */
  kpi?: React.ReactNode;
  kpiLabel?: React.ReactNode;
  /** Several stat tiles side by side. */
  stats?: ChartStat[];
  children: React.ReactNode;
  className?: string;
}) {
  const tiles: ChartStat[] =
    stats ?? (kpi !== undefined ? [{ label: kpiLabel ?? "", value: kpi }] : []);
  return (
    <section
      className={cn(
        "flex flex-col rounded-card border border-line-soft bg-surface px-5 pb-5 pt-[1.1rem] shadow-card",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold tracking-[-0.005em] text-ink">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-[12.5px] text-subtle">{subtitle}</p>
          )}
        </div>
        {to && (
          <RouteLink
            to={to}
            className="grid size-7 shrink-0 place-items-center rounded-full text-subtle transition hover:bg-surface-2 hover:text-primary"
            aria-label={`Open ${title}`}
          >
            <ChevronRight className="size-4" />
          </RouteLink>
        )}
      </div>
      {tiles.length > 0 && (
        <div
          className={cn(
            "mt-3.5 grid gap-2.5",
            tiles.length > 1 && "grid-cols-2",
          )}
        >
          {tiles.map((t, i) => (
            <div key={i} className="rounded-[13px] bg-surface-2 px-3.5 py-3">
              <p className="text-[11.5px] text-subtle">{t.label}</p>
              <p className="num font-display text-xl font-bold leading-tight tracking-[-0.01em] text-ink">
                {t.value}
              </p>
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 flex-1">{children}</div>
    </section>
  );
}

export function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="pt-2 font-display text-lg font-semibold tracking-[-0.01em] text-ink">
      {children}
    </h2>
  );
}
