import * as React from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { RouteLink } from "@/context/Router";
import { cn } from "@/lib/utils";

export type KpiTone = "brand" | "ok" | "info" | "warn" | "danger";

const TILE: Record<KpiTone, string> = {
  brand: "bg-primary-soft text-primary-text",
  ok: "bg-ok-soft text-ok-text",
  info: "bg-info-soft text-info-text",
  warn: "bg-warn-soft text-warn-text",
  danger: "bg-danger-soft text-danger-text",
};

/** A small pill beside the icon. Show one only when the data really has it. */
export interface KpiBadge {
  label: React.ReactNode;
  tone?: KpiTone;
  /** "up" or "down" adds an arrow; "dot" adds a status dot (for example "Now"). */
  mark?: "up" | "down" | "dot";
}

export interface KpiSegment {
  label: string;
  value: number;
  /** Any CSS colour, normally a theme variable such as var(--color-primary). */
  color: string;
}

/**
 * Clinova-style number card: icon tile, optional pill, label, big value with unit,
 * a sub line, and optionally a sparkline or a segmented bar built from real data.
 */
export function KpiCard({
  icon: Icon,
  tone = "brand",
  label,
  value,
  unit,
  sub,
  badge,
  spark,
  segments,
  to,
  className,
}: {
  icon: LucideIcon;
  tone?: KpiTone;
  label: React.ReactNode;
  value: React.ReactNode;
  unit?: React.ReactNode;
  sub?: React.ReactNode;
  badge?: KpiBadge;
  /** A real series, oldest first. Drawn as a small line at the bottom right. */
  spark?: number[];
  segments?: KpiSegment[];
  /** Screen to open from the card's arrow. */
  to?: string;
  className?: string;
}) {
  const hasSpark = !!spark && spark.length > 1;
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-card border border-line-soft bg-surface px-5 pb-4 pt-[1.15rem] shadow-card",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "grid size-[42px] shrink-0 place-items-center rounded-[13px]",
            TILE[tone],
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="flex items-center gap-1.5">
          {badge && <Pill {...badge} />}
          {to && (
            <RouteLink
              to={to}
              className="grid size-7 place-items-center rounded-full text-subtle transition hover:bg-surface-2 hover:text-primary"
              aria-label={typeof label === "string" ? `Open ${label}` : "Open"}
            >
              <ChevronRight className="size-4" />
            </RouteLink>
          )}
        </div>
      </div>
      <p className="mb-0.5 mt-[0.85rem] text-[13px] text-subtle">{label}</p>
      <div className={cn(hasSpark && "pr-[118px]")}>
        <p className="num font-display text-[1.6rem] font-bold leading-[1.1] tracking-[-0.02em] text-ink md:text-[1.85rem]">
          {value}
          {unit !== undefined && (
            <span className="ml-1.5 text-[0.9rem] font-medium tracking-normal text-subtle">
              {unit}
            </span>
          )}
        </p>
        {sub && <p className="mt-1.5 text-xs text-subtle">{sub}</p>}
      </div>
      {hasSpark && <Sparkline values={spark!} />}
      {segments && segments.length > 0 && <Segments segments={segments} />}
    </section>
  );
}

function Pill({ label, tone = "ok", mark }: KpiBadge) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        TILE[tone],
      )}
    >
      {mark === "up" && <ArrowUpRight className="size-3" aria-hidden />}
      {mark === "down" && <ArrowDownRight className="size-3" aria-hidden />}
      {mark === "dot" && (
        <span className="size-1.5 rounded-full bg-current" aria-hidden />
      )}
      {label}
    </span>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const w = 110;
  const h = 44;
  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = pad + ((w - pad * 2) * i) / (values.length - 1);
      const y = pad + (h - pad * 2) * (1 - (v - min) / span);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      className="absolute bottom-4 right-5"
      aria-hidden
    >
      <polyline
        points={pts}
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Segments({ segments }: { segments: KpiSegment[] }) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  return (
    <div className="mt-3.5">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-2">
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s) => (
              <span
                key={s.label}
                className="h-full rounded-full"
                style={{
                  width: `${(s.value / total) * 100}%`,
                  background: s.color,
                }}
              />
            ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1">
        {segments.map((s) => (
          <span
            key={s.label}
            className="inline-flex items-center gap-1.5 text-[11.5px] text-subtle"
          >
            <span
              className="size-2 rounded-[3px]"
              style={{ background: s.color }}
              aria-hidden
            />
            {s.label}{" "}
            <span className="num font-semibold text-ink">{s.value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
