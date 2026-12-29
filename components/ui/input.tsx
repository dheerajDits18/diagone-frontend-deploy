import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(({ className, invalid, ...props }, ref) => (
  <input
    ref={ref}
    aria-invalid={invalid || undefined}
    className={cn(
      "h-10 w-full rounded-ctl border border-hairline bg-surface px-3 text-sm text-ink placeholder:text-subtle/80 outline-none transition focus:border-primary focus:ring-[0.2rem] focus:ring-primary/18 disabled:bg-surface-2 disabled:text-subtle",
      invalid && "border-danger focus:border-danger focus:ring-danger/18",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
