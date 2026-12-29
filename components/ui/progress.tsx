import { cn } from "@/lib/utils";
export function Progress({
  value,
  className,
  tone = "teal",
}: {
  value: number;
  className?: string;
  tone?: "teal" | "blue" | "amber" | "rose" | "emerald";
}) {
  const color = {
    teal: "bg-primary",
    blue: "bg-info",
    amber: "bg-warn",
    rose: "bg-danger",
    emerald: "bg-ok",
  }[tone];
  return (
    <div
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-surface-2",
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-all", color)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}
