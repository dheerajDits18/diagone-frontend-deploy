"use client";

import * as React from "react";
import { ApiError } from "@/lib/api";
import type { DraftProblem } from "@/types/domain";

interface WithDraft {
  draft: { savedAt: string; problems: DraftProblem[] } | null;
}

/** Keys sorted and empty ones left out, because the API does not keep their order. */
const stable = (value: unknown) =>
  JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
export const sameContent = (a: unknown, b: unknown) => stable(a) === stable(b);

/**
 * Edits a draft that is saved and published in two steps. `stored` is what the API holds and `start` is
 * what the form opens with. Anything typed stays on screen when a request fails.
 */
export function useDraftEditor<R extends WithDraft, C>({
  item,
  stored,
  start,
  save,
  publish,
  onSaved,
}: {
  item: R;
  stored: C;
  start: C;
  save: (content: C, savedAt: string | null) => Promise<R>;
  publish: (savedAt: string) => Promise<R>;
  onSaved: (item: R) => void;
}) {
  const [content, setContent] = React.useState(start);
  const [busy, setBusy] = React.useState(false);
  const [conflict, setConflict] = React.useState(false);

  const isDirty = !sameContent(content, start);

  const run = async (work: () => Promise<R>): Promise<R | null> => {
    setBusy(true);
    try {
      const next = await work();
      onSaved(next);
      return next;
    } catch (reason) {
      // The API client has already toasted the failure.
      if (reason instanceof ApiError && reason.code === "VERSION_CONFLICT")
        setConflict(true);
      return null;
    } finally {
      setBusy(false);
    }
  };
  const saveDraft = () => run(() => save(content, item.draft?.savedAt ?? null));

  return {
    content,
    setContent,
    busy,
    isDirty,
    conflict,
    dismissConflict: () => setConflict(false),
    saveDraft,
    /** Saves what is on screen if it is not saved yet. Null when that failed. */
    prepare: async () =>
      item.draft && sameContent(content, stored) ? item : saveDraft(),
    publish: () => run(() => publish(item.draft?.savedAt ?? "")),
  };
}
