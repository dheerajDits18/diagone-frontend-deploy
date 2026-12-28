"use client";

import * as React from "react";
import type { OrderTest } from "@/types/domain";
import { CheckRow, Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

/** The doctor chooses the tests to correct and says why. */
export function SendBackDialog({
  tests,
  busy,
  onClose,
  onSend,
}: {
  /** The performed tests. */
  tests: OrderTest[];
  busy: boolean;
  onClose: () => void;
  onSend: (orderTestIds: string[], reason: string) => void;
}) {
  const [chosen, setChosen] = React.useState<string[]>(
    tests.length === 1 ? [tests[0].id] : [],
  );
  const [reason, setReason] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const send = () => {
    setTried(true);
    if (chosen.length && reason.trim()) onSend(chosen, reason.trim());
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        title="Send back to the technician"
        description="They can correct only the tests you choose, then sign and submit again."
        footer={
          <>
            <Button variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={send}>
              {busy ? "Sending…" : "Send back"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field
            label="Tests to correct"
            error={tried && !chosen.length ? "Choose at least one test" : null}
          >
            <div className="space-y-2">
              {tests.map((t) => (
                <CheckRow
                  key={t.id}
                  label={t.test.name}
                  checked={chosen.includes(t.id)}
                  disabled={busy}
                  onChange={(on) =>
                    setChosen((c) =>
                      on ? [...c, t.id] : c.filter((id) => id !== t.id),
                    )
                  }
                />
              ))}
            </div>
          </Field>
          <Field
            label="Reason"
            htmlFor="send-back-reason"
            error={
              tried && !reason.trim()
                ? "Say what the technician should correct"
                : null
            }
          >
            <Textarea
              id="send-back-reason"
              rows={3}
              maxLength={2000}
              disabled={busy}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              invalid={tried && !reason.trim()}
            />
          </Field>
          <p className="text-[12px] text-subtle">
            Your report is saved. The result you chose for these tests is
            cleared, so you choose it again after the correction. The values
            recorded now are kept.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
