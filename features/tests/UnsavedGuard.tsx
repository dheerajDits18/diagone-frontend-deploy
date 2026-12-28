"use client";

import * as React from "react";
import { useRouter } from "@/context/Router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

/**
 * Asks before unsaved changes are lost by following a link or closing the tab. The browser's Back
 * button can't be held up this way.
 */
export function UnsavedGuard({ when }: { when: boolean }) {
  const { navigate } = useRouter();
  const [target, setTarget] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!when) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const opensElsewhere =
        e.button !== 0 ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey ||
        link.target === "_blank" ||
        link.origin !== window.location.origin;
      if (opensElsewhere || link.pathname === window.location.pathname) return;
      // Before the link's own handler, which would leave at once.
      e.preventDefault();
      e.stopPropagation();
      setTarget(decodeURIComponent(link.pathname));
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [when]);

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && setTarget(null)}
    >
      <DialogContent
        title="Leave without saving?"
        footer={
          <>
            <Button variant="outline" onClick={() => setTarget(null)}>
              Stay
            </Button>
            <Button
              variant="destructive"
              onClick={() => target !== null && navigate(target)}
            >
              Leave without saving
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-muted">
          You have changes on this page that are not saved.
        </p>
      </DialogContent>
    </Dialog>
  );
}
