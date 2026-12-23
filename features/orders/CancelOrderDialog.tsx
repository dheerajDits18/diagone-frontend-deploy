"use client";

import * as React from "react";
import { toast } from "sonner";
import type { ApiOrder } from "@/lib/api-types";
import { describeApiError } from "@/lib/api";
import { orderApi } from "@/lib/orders-api";
import { Field } from "@/components/shared/Form";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CANCEL_REASONS = [
  "Patient request",
  "Insurance denied and patient declined self-pay",
  "Duplicate order",
  "Referral withdrawn by provider",
  "Patient unreachable",
];

/** Cancels an order through the API, which releases the held time and tells the practice. */
export function CancelOrderDialog({
  order,
  open,
  onOpenChange,
  onCancelled,
}: {
  order: ApiOrder;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCancelled: (order: ApiOrder) => void;
}) {
  const [reason, setReason] = React.useState(CANCEL_REASONS[0]);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await orderApi.cancel(
        order.id,
        note.trim() ? `${reason}. ${note.trim()}` : reason,
      );
      toast.success("Order cancelled", { description: order.orderNumber });
      onOpenChange(false);
      onCancelled(updated);
    } catch (reason) {
      setError(describeApiError(reason, "The order could not be cancelled."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent
        title="Cancel order"
        description="A held time is released."
        footer={
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              Keep order
            </Button>
            <Button variant="destructive" disabled={busy} onClick={cancel}>
              {busy ? "Cancelling…" : "Cancel order"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error && (
            <Banner tone="danger" title="Not cancelled">
              {error}
            </Banner>
          )}
          <Field label="Reason">
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CANCEL_REASONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Note" optional>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
