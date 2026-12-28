"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { DraftProblem } from "@/types/domain";

interface Editor {
  busy: boolean;
  isDirty: boolean;
  conflict: boolean;
  dismissConflict: () => void;
  saveDraft: () => Promise<Saved | null>;
  prepare: () => Promise<Saved | null>;
  publish: () => Promise<Saved | null>;
}
interface Saved {
  draft: { problems: DraftProblem[] } | null;
}

/** Save draft and Publish, with the question before publishing and the one after a clash with someone else. */
export function DraftActions({
  editor,
  hasDraft,
  what,
  onProblems,
  onPublished,
  onReload,
}: {
  editor: Editor;
  hasDraft: boolean;
  /** What gets published, for the messages: "VNG", "Medical history questions". */
  what: string;
  /** The draft is saved but can't be published yet. */
  onProblems: (first: DraftProblem) => void;
  onPublished: () => void;
  onReload: () => void;
}) {
  const [confirming, setConfirming] = React.useState(false);
  const { busy, isDirty } = editor;

  const save = async () => {
    if (await editor.saveDraft())
      toast.success("Draft saved", {
        description: "New orders change only when you publish it.",
      });
  };
  const ask = async () => {
    const saved = await editor.prepare();
    if (!saved) return;
    const problems = saved.draft?.problems ?? [];
    if (!problems.length) return setConfirming(true);
    toast.warning("Saved as a draft, but not ready to publish", {
      description: problems[0].message,
    });
    onProblems(problems[0]);
  };
  const publish = async () => {
    const done = await editor.publish();
    setConfirming(false);
    if (!done) return;
    toast.success(`${what}: published`, {
      description: "Orders submitted from now on use it.",
    });
    onPublished();
  };

  return (
    <>
      <Button variant="outline" onClick={save} disabled={busy || !isDirty}>
        Save draft
      </Button>
      <Button onClick={ask} disabled={busy || !(isDirty || hasDraft)}>
        Publish
      </Button>

      <Dialog
        open={confirming}
        onOpenChange={(open) => !busy && setConfirming(open)}
      >
        <DialogContent
          title={`Publish ${what}?`}
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => setConfirming(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button onClick={publish} disabled={busy}>
                {busy ? "Publishing…" : "Publish"}
              </Button>
            </>
          }
        >
          <ul className="list-disc space-y-1.5 pl-5 text-[13px] text-muted">
            <li>Orders submitted from now on use this version.</li>
            <li>
              Orders already submitted, and signed reports, stay as they are.
            </li>
            <li>
              A published version can&apos;t be edited. To change it again,
              publish a new one.
            </li>
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editor.conflict}
        onOpenChange={(open) => !open && editor.dismissConflict()}
      >
        <DialogContent
          title="Someone else changed this draft"
          footer={
            <>
              <Button variant="outline" onClick={editor.dismissConflict}>
                Stay on this page
              </Button>
              <Button onClick={onReload}>Reload</Button>
            </>
          }
        >
          <p className="text-[13px] text-muted">
            Your latest changes are not saved. Reload to see the other
            person&apos;s draft; what you changed here will be lost, so copy
            anything you want to keep first.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
