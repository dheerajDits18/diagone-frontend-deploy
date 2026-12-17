/**
 * Lightweight SVG charts in the design files' style: cyan and green bars,
 * a smooth area for utilisation, donuts and horizontal bar lists.
 * Fixed viewBox, scaled to the card width.
 */
import * as React from "react";

export const CHART_COLORS = ["#1ab2d8", "#2fbf71", "#9b8afb", "#f38744", "#f26b5b", "#4b8ef5", "#eab308"];

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / p) * p;
}

function YAxis({ max, h, top, fmt }: { max: number; h: number; top: number; fmt: (n: number) => string }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <g>
      {ticks.map((t) => {
        const y = top + h - t * h;
        return (
          <g key={t}>
            <line x1={34} x2={296} y1={y} y2={y} stroke="#eef1f4" />
            <text x={30} y={y + 3} textAnchor="end" fontSize={8} fill="#667085">
              {fmt(max * t)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function BarChart({ data, color = "#1ab2d8", fmt = (n) => String(Math.round(n)), label }: { data: { label: string; value: number }[]; color?: string; fmt?: (n: number) => string; label: string }) {
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const top = 8;
  const h = 120;
  const bw = Math.min(24, 200 / data.length);
  const step = 262 / data.length;
  return (
    <svg viewBox="0 0 300 150" className="w-full" role="img" aria-label={label}>
      <YAxis max={max} h={h} top={top} fmt={fmt} />
      {data.map((d, i) => {
        const bh = (d.value / max) * h;
        const x = 34 + step * i + step / 2 - bw / 2;
        return (
          <g key={d.label}>
            <rect x={x} y={top + h - bh} width={bw} height={bh} fill={color} rx={1}>
              <title>{`${d.label}: ${fmt(d.value)}`}</title>
            </rect>
            <text x={x + bw / 2} y={top + h + 12} textAnchor="middle" fontSize={8} fill="#667085">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function GroupedBars({ data, series, label }: { data: { label: string; values: number[] }[]; series: { name: string; color: string }[]; label: string }) {
  const max = niceMax(Math.max(...data.flatMap((d) => d.values)));
  const top = 8;
  const h = 110;
  const step = 262 / data.length;
  const bw = Math.min(14, step / (series.length + 1));
  return (
    <div>
      <svg viewBox="0 0 300 140" className="w-full" role="img" aria-label={label}>
        <YAxis max={max} h={h} top={top} fmt={(n) => String(Math.round(n))} />
        {data.map((d, i) => (
          <g key={d.label}>
            {d.values.map((v, j) => {
              const bh = (v / max) * h;
              const x = 34 + step * i + step / 2 - (bw * series.length) / 2 + j * bw;
              return (
                <rect key={j} x={x} y={top + h - bh} width={bw - 1} height={bh} fill={series[j].color}>
                  <title>{`${series[j].name}, ${d.label}: ${v}`}</title>
                </rect>
              );
            })}
            <text x={34 + step * i + step / 2} y={top + h + 12} textAnchor="middle" fontSize={8} fill="#667085">
              {d.label}
            </text>
          </g>
        ))}
      </svg>
      <Legend items={series.map((s) => ({ label: s.name, color: s.color }))} />
    </div>
  );
}

export function AreaChart({ values, labels, color = "#1ab2d8", label, max: fixedMax }: { values: number[]; labels: string[]; color?: string; label: string; max?: number }) {
  const max = fixedMax ?? niceMax(Math.max(...values));
  const top = 8;
  const h = 120;
  const pts = values.map((v, i) => [34 + (262 * i) / Math.max(1, values.length - 1), top + h - (v / max) * h] as const);
  const path = pts.reduce((acc, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    const cx = (px + x) / 2;
    return `${acc} C${cx},${py} ${cx},${y} ${x},${y}`;
  }, "");
  return (
    <svg viewBox="0 0 300 150" className="w-full" role="img" aria-label={label}>
      <YAxis max={max} h={h} top={top} fmt={(n) => (fixedMax === 100 ? `${Math.round(n)}%` : String(Math.round(n)))} />
      <path d={`${path} L${pts[pts.length - 1][0]},${top + h} L34,${top + h} Z`} fill={color} opacity={0.9} />
      {labels.map((l, i) => (
        <text key={i} x={34 + (262 * i) / Math.max(1, labels.length - 1)} y={top + h + 12} textAnchor="middle" fontSize={8} fill="#667085">
          {l}
        </text>
      ))}
    </svg>
  );
}

export function Donut({ data, label }: { data: { label: string; value: number; color?: string }[]; label: string }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = 40;
  const c = 2 * Math.PI * r;
  const offsets = data.reduce<number[]>((acc, d, i) => [...acc, (acc[i - 1] ?? 0) + (i === 0 ? 0 : (data[i - 1].value / total) * c)], []);
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 120 120" className="w-[150px]" role="img" aria-label={label}>
        <g transform="rotate(-90 60 60)">
          {data.map((d, i) => {
            const len = (d.value / total) * c;
            const el = (
              <circle key={d.label} cx={60} cy={60} r={r} fill="none" stroke={d.color ?? CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={22} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offsets[i]}>
                <title>{`${d.label}: ${d.value}`}</title>
              </circle>
            );
            return el;
          })}
        </g>
      </svg>
      <Legend items={data.map((d, i) => ({ label: d.label, color: d.color ?? CHART_COLORS[i % CHART_COLORS.length] }))} />
    </div>
  );
}

export function HBarList({ data, color }: { data: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-1.5">
      {data.map((d, i) => (
        <li key={d.label}>
          <p className="text-[11px] font-medium text-ink">{d.label}</p>
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 rounded-sm" style={{ width: `${(d.value / max) * 85}%`, background: color ?? CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="num text-[10px] text-subtle">{d.value}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1 text-[10.5px] font-medium text-ink">
          <span className="size-2 rounded-full" style={{ background: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}
