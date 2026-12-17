import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  ({ className, invalid, ...props }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "min-h-20 w-full rounded-md border border-[#d0d5dd] bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-slate-400 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-ring/50 disabled:bg-slate-50",
        invalid && "border-rose-400 focus:ring-rose-200",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";
