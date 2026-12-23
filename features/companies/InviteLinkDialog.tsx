"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fmtStamp } from "@/lib/dates";
import type { InvitationResult } from "@/types/auth";

/**
 * Shows an owner's set-password link once (SA7), and says whether the API emailed it (`delivered`).
 * The parent holds the result only while this is open and drops it on close: never in storage or the URL.
 */
export function InviteLinkDialog({ invitation, replaced, onClose }: { invitation: InvitationResult | null; replaced?: boolean; onClose: () => void }) {
  const [copied, setCopied] = React.useState(false);
  const link = invitation?.link ?? "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Link copied.");
    } catch {
      toast.error("Could not copy. Select the link and copy it yourself.");
    }
  };

  return (
    <Dialog open={!!invitation} onOpenChange={(open) => !open && (setCopied(false), onClose())}>
      <DialogContent
        title="Owner invitation link"
        footer={
          <Button onClick={() => (setCopied(false), onClose())}>Done</Button>
        }
      >
        <div className="space-y-3">
          {invitation?.delivered ? (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
              We emailed this link to the owner. It is shown here only once, in case the email does not arrive.
              {replaced ? " Any earlier link for this owner no longer works." : ""}
            </p>
          ) : (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
              We did not email this. Send it to the owner yourself. It is shown only once.
              {replaced ? " Any earlier link for this owner no longer works." : ""}
            </p>
          )}
          {link ? (
            <div className="flex gap-2">
              <Input readOnly value={link} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} className="font-mono text-[12px]" />
              <Button variant="outline" onClick={copy}>
                {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          ) : (
            <p className="text-[13px] text-muted">The link was not returned. Create a new link from the company page.</p>
          )}
          {invitation && <p className="text-[12px] text-subtle">Expires {fmtStamp(invitation.expiresAt)}. It works once.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
