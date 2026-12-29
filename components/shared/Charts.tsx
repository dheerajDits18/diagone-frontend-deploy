/**
 * Lightweight SVG charts in the Clinova style. Colours come from the theme's CSS variables,
 * so they follow the theme and dark mode. Fixed viewBox, scaled to the card width.
 */
import * as React from "react";

/** Series colours, in order: primary, light brand, amber, green, blue, violet, coral. */
export const CHART_COLORS = [
  "var(--color-primary)",
  "var(--color-brand-2)",
  "var(--color-chart-orange)",
  "var(--color-chart-green)",
  "var(--color-chart-blue)",
  "var(--color-chart-violet)",
  "var(--color-chart-coral)",
];

const GRID = "var(--color-line-soft)";
const AXIS = "var(--color-subtle)";
const AXIS_SIZE = 8.5;
const LEFT = 34;
const RIGHT = 296;

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / p) * p;
}

function AxisText({
  x,
  y,
  anchor = "middle",
  children,
}: {
  x: number;
  y: number;
  anchor?: "start" | "middle" | "end";
  children: React.ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={AXIS_SIZE}
      style={{ fill: AXIS }}
    >
      {children}
    </text>
  );
}

function YAxis({
  max,
  h,
  top,
  fmt,
}: {
  max: number;
  h: number;
  top: number;
  fmt: (n: number) => string;
}) {
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <g>
      {ticks.map((t) => {
        const y = top + h - t * h;
        return (
          <g key={t}>
            <line
              x1={LEFT}
              x2={RIGHT}
              y1={y}
              y2={y}
              style={{ stroke: GRID }}
              strokeDasharray={t === 0 ? undefined : "3 3"}
            />
            <AxisText x={LEFT - 4} y={y + 3} anchor="end">
              {fmt(max * t)}
            </AxisText>
          </g>
        );
      })}
    </g>
  );
}

/** A bar with rounded top corners only. */
function barPath(x: number, y: number, w: number, h: number) {
  if (h <= 0 || w <= 0) return "";
  const r = Math.min(3, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

export function BarChart({
  data,
  color = CHART_COLORS[0],
  fmt = (n) => String(Math.round(n)),
  label,
}: {
  data: { label: string; value: number }[];
  color?: string;
  fmt?: (n: number) => string;
  label: string;
}) {
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const top = 8;
  const h = 120;
  const step = (RIGHT - LEFT) / data.length;
  const bw = Math.min(22, step * 0.55);
  return (
    <svg viewBox="0 0 300 150" className="w-full" role="img" aria-label={label}>
      <YAxis max={max} h={h} top={top} fmt={fmt} />
      {data.map((d, i) => {
        const bh = (d.value / max) * h;
        const x = LEFT + step * i + step / 2 - bw / 2;
        return (
          <g key={d.label}>
            <path d={barPath(x, top + h - bh, bw, bh)} style={{ fill: color }}>
              <title>{`${d.label}: ${fmt(d.value)}`}</title>
            </path>
            <AxisText x={x + bw / 2} y={top + h + 13}>
              {d.label}
            </AxisText>
          </g>
        );
      })}
    </svg>
  );
}

export function GroupedBars({
  data,
  series,
  label,
}: {
  data: { label: string; values: number[] }[];
  series: { name: string; color: string }[];
  label: string;
}) {
  const max = niceMax(Math.max(...data.flatMap((d) => d.values)));
  const top = 8;
  const h = 110;
  const step = (RIGHT - LEFT) / data.length;
  const bw = Math.min(14, step / (series.length + 1));
  return (
    <div>
      <svg
        viewBox="0 0 300 140"
        className="w-full"
        role="img"
        aria-label={label}
      >
        <YAxis max={max} h={h} top={top} fmt={(n) => String(Math.round(n))} />
        {data.map((d, i) => (
          <g key={d.label}>
            {d.values.map((v, j) => {
              const bh = (v / max) * h;
              const x =
                LEFT + step * i + step / 2 - (bw * series.length) / 2 + j * bw;
              return (
                <path
                  key={j}
                  d={barPath(x + 0.75, top + h - bh, bw - 1.5, bh)}
                  style={{ fill: series[j].color }}
                >
                  <title>{`${series[j].name}, ${d.label}: ${v}`}</title>
                </path>
              );
            })}
            <AxisText x={LEFT + step * i + step / 2} y={top + h + 13}>
              {d.label}
            </AxisText>
          </g>
        ))}
      </svg>
      <Legend items={series.map((s) => ({ label: s.name, color: s.color }))} />
    </div>
  );
}

export function AreaChart({
  values,
  labels,
  color = CHART_COLORS[0],
  label,
  max: fixedMax,
}: {
  values: number[];
  labels: string[];
  color?: string;
  label: string;
  max?: number;
}) {
  const id = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const max = fixedMax ?? niceMax(Math.max(...values));
  const top = 8;
  const h = 120;
  const span = RIGHT - LEFT;
  const pts = values.map(
    (v, i) =>
      [
        LEFT + (span * i) / Math.max(1, values.length - 1),
        top + h - (v / max) * h,
      ] as const,
  );
  const path = pts.reduce((acc, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    const cx = (px + x) / 2;
    return `${acc} C${cx},${py} ${cx},${y} ${x},${y}`;
  }, "");
  return (
    <svg viewBox="0 0 300 150" className="w-full" role="img" aria-label={label}>
      <defs>
        <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.18 }} />
          <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <YAxis
        max={max}
        h={h}
        top={top}
        fmt={(n) =>
          fixedMax === 100 ? `${Math.round(n)}%` : String(Math.round(n))
        }
      />
      <path
        d={`${path} L${pts[pts.length - 1][0]},${top + h} L${LEFT},${top + h} Z`}
        fill={`url(#area-${id})`}
      />
      <path
        d={path}
        fill="none"
        style={{ stroke: color }}
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {labels.map((l, i) => (
        <AxisText
          key={i}
          x={LEFT + (span * i) / Math.max(1, labels.length - 1)}
          y={top + h + 13}
        >
          {l}
        </AxisText>
      ))}
    </svg>
  );
}

export function Donut({
  data,
  label,
}: {
  data: { label: string; value: number; color?: string }[];
  label: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = 40;
  const c = 2 * Math.PI * r;
  const colorOf = (d: { color?: string }, i: number) =>
    d.color ?? CHART_COLORS[i % CHART_COLORS.length];
  const offsets = data.reduce<number[]>(
    (acc, d, i) => [
      ...acc,
      (acc[i - 1] ?? 0) + (i === 0 ? 0 : (data[i - 1].value / total) * c),
    ],
    [],
  );
  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 120 120"
        className="w-[150px]"
        role="img"
        aria-label={label}
      >
        <circle
          cx={60}
          cy={60}
          r={r}
          fill="none"
          style={{ stroke: "var(--color-surface-2)" }}
          strokeWidth={16}
        />
        <g transform="rotate(-90 60 60)">
          {data.map((d, i) => {
            const len = Math.max(0, (d.value / total) * c - 1.5);
            return (
              <circle
                key={d.label}
                cx={60}
                cy={60}
                r={r}
                fill="none"
                style={{ stroke: colorOf(d, i) }}
                strokeWidth={16}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offsets[i]}
              >
                <title>{`${d.label}: ${d.value}`}</title>
              </circle>
            );
          })}
        </g>
      </svg>
      <Legend
        items={data.map((d, i) => ({ label: d.label, color: colorOf(d, i) }))}
      />
    </div>
  );
}

export function HBarList({
  data,
  color,
}: {
  data: { label: string; value: number }[];
  color?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-2.5">
      {data.map((d, i) => (
        <li key={d.label}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[12px] font-medium text-ink">
              {d.label}
            </p>
            <span className="num text-[11.5px] font-semibold text-subtle">
              {d.value}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-surface-2">
            <div
              className="h-2 rounded-full"
              style={{
                width: `${(d.value / max) * 100}%`,
                background: color ?? CHART_COLORS[i % CHART_COLORS.length],
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Legend({
  items,
}: {
  items: { label: string; color: string }[];
}) {
  return (
    <div className="mt-2 flex flex-wrap justify-center gap-x-3.5 gap-y-1">
      {items.map((it) => (
        <span
          key={it.label}
          className="inline-flex items-center gap-1.5 text-[11.5px] text-subtle"
        >
          <span
            className="size-2 rounded-[3px]"
            style={{ background: it.color }}
          />
          {it.label}
        </span>
      ))}
    </div>
  );
}
