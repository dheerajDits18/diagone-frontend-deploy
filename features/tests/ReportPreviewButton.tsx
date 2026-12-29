"use client";

import * as React from "react";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { testBuilderApi } from "@/lib/test-builder-api";
import type { TestContent } from "@/types/domain";

/** Long enough for a new tab to finish loading the file after the dialog closes. */
const KEEP_FILE_MS = 60_000;

/** Opens the real report PDF for this content, filled with made-up data. */
export function ReportPreviewButton({
  testId,
  content,
}: {
  testId: string;
  content: TestContent;
}) {
  const [url, setUrl] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const open = async () => {
    setBusy(true);
    try {
      const file = await testBuilderApi.reportPreview(testId, content);
      setUrl(URL.createObjectURL(file));
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    if (url) setTimeout(() => URL.revokeObjectURL(url), KEEP_FILE_MS);
    setUrl(null);
  };
  return (
    <>
      <Button variant="outline-primary" onClick={open} disabled={busy}>
        <FileText /> {busy ? "Opening…" : "Preview report"}
      </Button>
      {url && (
        <Dialog open onOpenChange={(next) => !next && close()}>
          <DialogContent
            className="h-[92vh]" size="wide"
            title="Report preview"
            description="Made-up data. Nothing here is saved."
            footer={
              <>
                <Button variant="outline" asChild>
                  <a href={url} target="_blank" rel="noopener">
                    Open in a new tab
                  </a>
                </Button>
                <Button onClick={close}>Close</Button>
              </>
            }
          >
            <iframe
              src={url}
              title="Report preview"
              className="h-full min-h-[60vh] w-full rounded border border-hairline"
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
