import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  ({ className, invalid, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "h-8 w-full rounded-md border border-[#d0d5dd] bg-surface px-3 text-[13px] text-ink placeholder:text-slate-400 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-ring/50 disabled:bg-slate-50 disabled:text-slate-500",
        invalid && "border-rose-400 focus:border-rose-500 focus:ring-rose-200",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";
