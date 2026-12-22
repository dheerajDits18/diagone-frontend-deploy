"use client";

import * as React from "react";
import { KeyRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "@/context/Router";
import { Button } from "@/components/ui/button";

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
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm rounded-lg border border-hairline bg-surface p-6 shadow-sm">
        <KeyRound className="mx-auto size-8 text-primary" aria-hidden />
        <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-center text-lg font-semibold text-ink outline-none">
          You opened {kind} link
        </h1>
        <p className="mt-2 text-center text-sm leading-6 text-muted">
          You are signed in as <span className="font-medium text-ink">{def.persona.name}</span>. To use the link, sign out first. If the link was sent to
          you for this account, you can also stay signed in and ignore it.
        </p>
        <div className="mt-6 space-y-2">
          <Button type="button" className="h-11 w-full" onClick={signOutNow}>
            Sign out and use the link
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => {
              clearPendingLink();
              navigate(def.home);
            }}
          >
            Stay signed in
          </Button>
        </div>
      </div>
    </main>
  );
}
