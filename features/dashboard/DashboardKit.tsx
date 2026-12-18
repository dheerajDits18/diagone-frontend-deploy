"use client";
import { RouteLink } from "@/context/Router";


import * as React from "react";
import { ChevronRight } from "lucide-react";
import { useData } from "@/context/DataStore";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface DashFilters {
  channel: string;
  practice: string;
  date: string;
}
export const DEFAULT_FILTERS: DashFilters = { channel: "all", practice: "all", date: "monthly" };

export const DATE_PRESETS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "annually", label: "Annually" },
];

/** Channel / Practices / Date filter row with Apply and Clear. */
export function DashFilterBar({ value, onApply, showPractice = true }: { value: DashFilters; onApply: (f: DashFilters) => void; showPractice?: boolean }) {
  const data = useData();
  const [draft, setDraft] = React.useState(value);
  const dirty = JSON.stringify(draft) !== JSON.stringify(value);
  const practiceSelected = draft.practice !== "all";
  return (
    <div className="flex flex-wrap items-end gap-3 border-b border-hairline bg-surface px-4 py-3 md:px-5">
      <div className="space-y-1">
        <Label>Channel</Label>
        <Select value={draft.channel} onValueChange={(v) => setDraft({ ...draft, channel: v })}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All channel</SelectItem>
            <SelectItem value="portal">Portal</SelectItem>
            <SelectItem value="fax">Fax</SelectItem>
            <SelectItem value="email">Email</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {showPractice && (
        <div className="space-y-1">
          <Label>Practices</Label>
          <Select value={draft.practice} onValueChange={(v) => setDraft({ ...draft, practice: v })}>
            <SelectTrigger className={cn("w-44", practiceSelected && "text-accent")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All practices</SelectItem>
              {data.practices.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-1">
        <Label>Date</Label>
        <Select value={draft.date} onValueChange={(v) => setDraft({ ...draft, date: v })}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Select date" />
          </SelectTrigger>
          <SelectContent>
            {DATE_PRESETS.map((d) => (
              <SelectItem key={d.value} value={d.value}>
                {d.label}
              </SelectItem>
            ))}
            <SelectSeparator />
            <SelectItem value="custom">Custom date range</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button variant={dirty ? "default" : "outline"} disabled={!dirty} onClick={() => onApply(draft)} className={cn(!dirty && "bg-slate-100 text-slate-400")}>
        Apply
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          setDraft(DEFAULT_FILTERS);
          onApply(DEFAULT_FILTERS);
        }}
      >
        Clear
      </Button>
    </div>
  );
}

/** Deterministic multiplier so filtered dashboards change believably. */
export function filterFactor(f: DashFilters): number {
  let h = 0;
  for (const ch of `${f.channel}|${f.practice}|${f.date}`) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const base = f.practice === "all" ? 1 : 0.18 + (h % 20) / 100;
  const ch = f.channel === "all" ? 1 : f.channel === "portal" ? 0.7 : f.channel === "fax" ? 0.22 : 0.08;
  const dt = { today: 0.05, yesterday: 0.05, "7d": 0.25, monthly: 1, quarterly: 2.9, annually: 11.2, custom: 1 }[f.date] ?? 1;
  return base * ch * dt;
}

export function ChartCard({ title, to, kpi, kpiLabel, children, className }: { title: string; to?: string; kpi?: React.ReactNode; kpiLabel?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col rounded-md border border-hairline bg-surface p-4", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-[12.5px] font-semibold text-ink">{title}</h3>
        {to ? (
          <RouteLink to={`${to}`} className="text-ink hover:text-primary" aria-label={`Open ${title}`}>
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

/** Big ratio card: "COMPLETED 0/16 Insurance verification". */
export function RatioCard({ title, eyebrow, value, total, caption, to }: { title: string; eyebrow: string; value: number; total: number; caption: string; to?: string }) {
  return (
    <ChartCard title={title} to={to}>
      <div className="flex h-full flex-col items-center justify-center py-3 text-center">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink">{eyebrow}</p>
        <p className="num mt-1 text-[38px] font-semibold leading-none text-ink">
          {value}/{total}
        </p>
        <p className="mt-2 text-[12px] text-ink">{caption}</p>
      </div>
    </ChartCard>
  );
}

export function GroupTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-2 text-[17px] font-semibold text-ink">{children}</h2>;
}
