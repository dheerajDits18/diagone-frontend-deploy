import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AUTH_INPUT_CLASS } from "@/components/auth/PasswordField";
import { cn } from "@/lib/utils";

/** A text input for the auth screens with an icon on the left. */
export const AuthInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { icon: LucideIcon; invalid?: boolean }>(
  ({ icon: Icon, className, ...props }, ref) => (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
      <Input ref={ref} className={cn(AUTH_INPUT_CLASS, "pl-10", className)} {...props} />
    </div>
  ),
);
AuthInput.displayName = "AuthInput";
