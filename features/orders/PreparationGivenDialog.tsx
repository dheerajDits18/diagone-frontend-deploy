"use client";

import * as React from "react";
import type { PreparationHow } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { describeApiError } from "@/lib/api";
import { orderApi } from "@/lib/orders-api";
import { PREPARATION_HOW } from "@/lib/order-status";
import { RadioGroup } from "@/components/shared/Form";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface Props {
  order: ApiOrder;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMarked: (order: ApiOrder) => void;
}

const OPTIONS = (
  Object.entries(PREPARATION_HOW) as [PreparationHow, string][]
).map(([value, label]) => ({ value, label }));

/** Staff record that the patient got the preparation instructions, and how (NS13). Nothing is sent. */
export function PreparationGivenDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <PreparationGivenForm {...props} />}
    </Dialog>
  );
}

function PreparationGivenForm({ order, onOpenChange, onMarked }: Props) {
  const [how, setHow] = React.useState<PreparationHow | "">("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const mark = async () => {
    if (busy || !how) return;
    setBusy(true);
    setError(null);
    try {
      // The API client shows the API's own "Marked as given" message.
      const updated = await orderApi.markPreparationGiven(order.id, how);
      onOpenChange(false);
      onMarked(updated);
    } catch (reason) {
      setError(describeApiError(reason, "It could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent
      title="Mark preparation as given"
      description="Only once the patient has the instructions. Diagone does not send them. Your name and the time are saved."
      footer={
        <>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Go back
          </Button>
          <Button disabled={busy || !how} onClick={mark}>
            {busy ? "Saving…" : "Mark as given"}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-[13px]">
        {error && (
          <Banner tone="danger" title="Not saved">
            {error}
          </Banner>
        )}
        <p>How did the patient get the instructions?</p>
        <RadioGroup
          name="preparation-how"
          value={how}
          onChange={setHow}
          options={OPTIONS}
          disabled={busy}
        />
        <p className="text-[12.5px] text-subtle">
          If the visit moves to another time or its tests change, you will be
          asked again.
        </p>
      </div>
    </DialogContent>
  );
}
