"use client";

import * as React from "react";
import { FileText, Info, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { DocumentKind, OrderDocument } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import {
  documentUrl,
  MAX_FILE_MB,
  orderApi,
  UPLOAD_KINDS,
} from "@/lib/orders-api";
import { FileDrop, FileList } from "@/components/shared/FileDrop";
import { Badge } from "@/components/ui/badge";
import { StepCard } from "./WizardChrome";

/**
 * Step 4. Files are attached to the saved draft through the API and open again from the order (O7).
 * The draft is saved before this step opens, so there is always an order to attach to.
 */
export function StepDocuments({
  orderId,
  documents,
  onChanged,
  onBusy,
}: {
  orderId: string;
  documents: OrderDocument[];
  onChanged: (order: ApiOrder) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [working, setWorking] = React.useState<string | null>(null);

  const run = async (
    kind: DocumentKind,
    work: () => Promise<ApiOrder>,
    done?: string,
  ) => {
    if (working) return;
    setWorking(kind);
    onBusy(true);
    try {
      onChanged(await work());
      if (done) toast.success("Document attached", { description: done });
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setWorking(null);
      onBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        {UPLOAD_KINDS.map(({ kind, label }) => {
          const files = documents.filter((d) => d.kind === kind);
          return (
            <StepCard
              key={kind}
              icon={FileText}
              title={label}
              description="Optional"
              actions={
                files.length > 0 ? (
                  <Badge tone="teal">{files.length} attached</Badge>
                ) : undefined
              }
            >
              <FileDrop
                compact
                maxMb={MAX_FILE_MB}
                accept="application/pdf,image/png,image/jpeg"
                formats="PDF, PNG or JPEG"
                disabled={working !== null}
                onFile={(f, raw) =>
                  raw &&
                  run(
                    kind,
                    () => orderApi.addDocument(orderId, kind, raw),
                    f.name,
                  )
                }
              />
              {working === kind && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-subtle">
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />{" "}
                  Working…
                </p>
              )}
              <FileList
                files={files.map((d) => ({ id: d.id, name: d.fileName }))}
                onRemove={
                  working
                    ? undefined
                    : (id) =>
                        run(kind, () => orderApi.removeDocument(orderId, id))
                }
                onOpen={(id) =>
                  window.open(documentUrl(orderId, id), "_blank", "noopener")
                }
              />
            </StepCard>
          );
        })}
      </div>
      <div className="flex items-center gap-2 rounded-ctl border border-info/20 bg-info-soft px-4 py-3 text-[12.5px] text-muted">
        <Info className="size-4 shrink-0 text-info-text" aria-hidden />
        PDF, PNG or JPEG, up to {MAX_FILE_MB} MB each. You can submit without
        documents.
      </div>
    </div>
  );
}
