import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-[0.45rem] whitespace-nowrap rounded-ctl border border-transparent text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-white shadow-brand hover:bg-primary-hover",
        secondary: "bg-deep text-white hover:bg-deep/90",
        outline: "border-hairline bg-surface text-ink hover:bg-surface-2",
        "outline-primary":
          "border-primary bg-surface text-primary-text hover:bg-primary hover:text-white",
        ghost: "text-ink hover:bg-surface-2",
        soft: "bg-primary-soft text-primary-text hover:bg-primary hover:text-white",
        destructive: "bg-danger text-white hover:bg-danger/90",
        "destructive-outline":
          "border-danger bg-surface text-danger-text hover:bg-danger hover:text-white",
        link: "border-0 text-primary-text underline-offset-4 hover:underline px-0 h-auto",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-8 rounded-ctl-sm px-[0.7rem] text-[13px]",
        lg: "h-12 rounded-[14px] px-[1.35rem] text-base",
        icon: "size-10 text-[1.1rem]",
        "icon-sm": "size-8 rounded-[9px]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : (type ?? "button")}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
export { buttonVariants };
