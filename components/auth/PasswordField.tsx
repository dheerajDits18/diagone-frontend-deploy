"use client";

import * as React from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Sizes and focus ring for fields on the auth screens: 16 px text on phones stops iOS zooming in. */
export const AUTH_INPUT_CLASS = "h-[46px] rounded-[13px] text-base sm:text-sm";

type PasswordFieldProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  id: string;
  invalid?: boolean;
  /** Shows a lock icon on the left, matching the email field on the sign-in screens. */
  leadingIcon?: boolean;
};

/** A password input with a show/hide toggle. The toggle never submits the form. */
export function PasswordField({
  id,
  invalid,
  leadingIcon,
  className,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      {leadingIcon && (
        <Lock
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle"
          aria-hidden
        />
      )}
      <Input
        id={id}
        type={visible ? "text" : "password"}
        invalid={invalid}
        className={cn(
          AUTH_INPUT_CLASS,
          "pr-11",
          leadingIcon && "pl-10",
          className,
        )}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={id}
        // 44 × 44 px hit area, centred on the field.
        className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {visible ? (
          <EyeOff className="size-4" aria-hidden />
        ) : (
          <Eye className="size-4" aria-hidden />
        )}
      </button>
    </div>
  );
}
