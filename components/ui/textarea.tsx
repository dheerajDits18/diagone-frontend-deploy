import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(({ className, invalid, ...props }, ref) => (
  <textarea
    ref={ref}
    aria-invalid={invalid || undefined}
    className={cn(
      "min-h-20 w-full rounded-ctl border border-hairline bg-surface px-3 py-2 text-sm text-ink placeholder:text-subtle/80 outline-none transition focus:border-primary focus:ring-[0.2rem] focus:ring-primary/18 disabled:bg-surface-2 disabled:text-subtle",
      invalid && "border-danger focus:ring-danger/18",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
