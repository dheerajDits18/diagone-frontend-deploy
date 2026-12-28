"use client";

import * as React from "react";
import { CheckRow } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

/** The doctor's last step: "I have read and confirmed", which signs and locks the report. */
export function SignDialog({
  busy,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [confirmed, setConfirmed] = React.useState(false);
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        title="Sign and finalize"
        footer={
          <>
            <Button variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={!confirmed || busy} onClick={onConfirm}>
              {busy ? "Signing…" : "Confirm Submit"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <CheckRow
            checked={confirmed}
            onChange={setConfirmed}
            label="I have read and confirmed the information in this report"
          />
          <p className="text-[11.5px] text-subtle">
            Confirming records your electronic signature, locks this version and
            saves the final report as a PDF on the portal. It is not sent by
            email or fax.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
