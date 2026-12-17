import { cn } from "@/lib/utils";
export function Progress({ value, className, tone = "teal" }: { value: number; className?: string; tone?: "teal" | "blue" | "amber" | "rose" | "emerald" }) {
  const color = { teal: "bg-primary", blue: "bg-secondary", amber: "bg-amber-500", rose: "bg-rose-500", emerald: "bg-emerald-500" }[tone];
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-100", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
