"use client";

import * as React from "react";
import { toast } from "sonner";
import type { ApiOrder } from "@/lib/api-types";
import { describeApiError } from "@/lib/api";
import { MAX_FILE_MB, orderApi } from "@/lib/orders-api";
import { FileDrop } from "@/components/shared/FileDrop";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface Props {
  order: ApiOrder;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploaded: (order: ApiOrder) => void;
}

/** Attaches the hearing test that a test on the order needs (NS14). It opens from the Documents tab after. */
export function HearingTestDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <HearingTestForm {...props} />}
    </Dialog>
  );
}

function HearingTestForm({ order, onOpenChange, onUploaded }: Props) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const upload = async (file: File) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await orderApi.addDocument(
        order.id,
        "hearing_test",
        file,
      );
      onOpenChange(false);
      toast.success("Hearing test attached", { description: file.name });
      onUploaded(updated);
    } catch (reason) {
      setError(describeApiError(reason, "The file could not be attached."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent
      title="Upload hearing test"
      description={`Attach the patient's hearing test to order ${order.orderNumber}. It is saved as soon as you choose the file.`}
      footer={
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => onOpenChange(false)}
        >
          Go back
        </Button>
      }
    >
      <div className="space-y-3 text-[13px]">
        {error && (
          <Banner tone="danger" title="Not attached">
            {error}
          </Banner>
        )}
        <FileDrop
          maxMb={MAX_FILE_MB}
          accept="application/pdf,image/png,image/jpeg"
          formats="PDF, PNG or JPEG"
          disabled={busy}
          onFile={(_, file) => file && void upload(file)}
        />
        <p className="text-[12px] text-subtle" role="status">
          {busy ? "Uploading…" : `One file, up to ${MAX_FILE_MB} MB.`}
        </p>
      </div>
    </DialogContent>
  );
}
