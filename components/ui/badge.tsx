import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-[0.35rem] rounded-full px-[0.6rem] py-[0.2rem] text-xs font-semibold leading-[1.4] whitespace-nowrap [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "bg-surface-2 text-muted",
        emerald: "bg-ok-soft text-ok-text",
        amber: "bg-warn-soft text-warn-text",
        rose: "bg-danger-soft text-danger-text",
        teal: "bg-primary-soft text-primary-text",
        blue: "bg-info-soft text-info-text",
        violet: "bg-violet-50 text-violet-700",
        dark: "bg-deep text-white",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({
  className,
  tone,
  dot,
  children,
  ...props
}: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone }), className)} {...props}>
      {dot && <span className="size-1.5 rounded-full bg-current opacity-90" />}
      {children}
    </span>
  );
}
