"use client";

import * as React from "react";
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
      <div>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="m-0 text-[1.6rem] font-bold leading-tight text-ink outline-none"
        >
          You opened {kind} link
        </h1>
        <p className="mt-[0.35rem] text-sm leading-6 text-subtle">
          You are signed in as{" "}
          <span className="font-medium text-ink">{def.persona.name}</span>. To
          use the link, sign out first. If the link was sent to you for this
          account, you can also stay signed in and ignore it.
        </p>
      </div>
      <div className="mt-7 space-y-2.5">
        <Button
          type="button"
          className="h-[46px] w-full rounded-[13px] text-sm"
          onClick={signOutNow}
        >
          Sign out and use the link
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-[46px] w-full rounded-[13px] text-sm"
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
