"use client";

import * as React from "react";
import { KeyRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "@/context/Router";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/AuthShell";

/**
 * Shown when a reset or invitation link is opened while someone is already signed in. The link
 * belongs to whoever it was sent to, so it is never used silently: the person chooses.
 */
export function LinkWhileSignedIn() {
  const { def, pendingLink, clearPendingLink, signOutNow } = useAuth();
  const { navigate } = useRouter();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => headingRef.current?.focus(), []);
  if (!pendingLink) return null;
  const kind = pendingLink.invite ? "an invitation" : "a password reset";

  return (
    <AuthShell>
      <div className="text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-50 text-amber-600 ring-8 ring-amber-50/60">
          <KeyRound className="size-5" aria-hidden />
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="mt-5 text-2xl font-semibold tracking-tight text-ink outline-none">
          You opened {kind} link
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          You are signed in as <span className="font-medium text-ink">{def.persona.name}</span>. To use the link, sign out first. If the link was sent to
          you for this account, you can also stay signed in and ignore it.
        </p>
      </div>
      <div className="mt-7 space-y-2.5">
        <Button type="button" className="h-11 w-full rounded-lg! bg-gradient-to-b from-primary to-primary-hover text-sm shadow-sm shadow-primary/30" onClick={signOutNow}>
          Sign out and use the link
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full rounded-lg! text-sm"
          onClick={() => {
            clearPendingLink();
            navigate(def.home);
          }}
        >
          Stay signed in
        </Button>
      </div>
    </AuthShell>
  );
}
