import { Check, Circle } from "lucide-react";
import { PASSWORD_CHECKS } from "@/types/auth";

/**
 * The password requirements, each marked as met or not as the user types. An icon and hidden text
 * both carry the state, so colour is not the only signal. Link it to the field with aria-describedby.
 */
export function PasswordRules({ id, password }: { id: string; password: string }) {
  return (
    <ul id={id} className="space-y-1 text-[13px]" aria-label="Password requirements">
      {PASSWORD_CHECKS.map((part) => {
        const met = part.test(password);
        return (
          <li key={part.id} className={met ? "flex items-center gap-1.5 text-emerald-700" : "flex items-center gap-1.5 text-muted"}>
            {met ? <Check className="size-3.5 shrink-0" aria-hidden /> : <Circle className="size-3.5 shrink-0" aria-hidden />}
            {part.label}
            <span className="sr-only">{met ? " (met)" : " (not met)"}</span>
          </li>
        );
      })}
    </ul>
  );
}
