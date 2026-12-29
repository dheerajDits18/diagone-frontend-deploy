import * as React from "react";
import { cn } from "@/lib/utils";

/** Keyboard key hint, as in the Clinova search box ("Ctrl K"). */
export function Kbd({
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-flex h-6 items-center rounded-md border border-hairline bg-surface-2 px-1.5 font-sans text-[11px] font-semibold text-subtle",
        className,
      )}
      {...props}
    />
  );
}
