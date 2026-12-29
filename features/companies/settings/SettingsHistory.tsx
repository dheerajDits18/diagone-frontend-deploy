"use client";

import * as React from "react";
import { ErrorState } from "@/components/shared/LoadState";
import { Section } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { activityText } from "@/lib/activity-text";
import { describeApiError } from "@/lib/api";
import { fmtStampZone } from "@/lib/dates";
import { deadlinesApi } from "@/lib/deadlines-api";
import { withZoneLabels } from "@/lib/deadlines";
import { useLoad } from "@/lib/use-load";

const STEP = 10;
/** The most the API returns at once. The full list is in the company's activity log. */
const MAX = 200;

/** Who changed what on this tab, newest first. `changes` goes up after each save, to load it again. */
export function SettingsHistory({ changes }: { changes: number }) {
  const [limit, setLimit] = React.useState(STEP);
  const load = useLoad(`deadline-history:${limit}:${changes}`, () =>
    deadlinesApi.history(limit),
  );
  // Keep the list on screen while a longer or newer one loads.
  const [shown, setShown] = React.useState(load.data);
  if (load.data && load.data !== shown) setShown(load.data);

  return (
    <Section title="History">
      {load.status === "error" ? (
        <ErrorState
          message={describeApiError(load.error)}
          onRetry={load.reload}
        />
      ) : !shown ? (
        <p className="text-[12.5px] text-subtle">Loading…</p>
      ) : !shown.items.length ? (
        <p className="text-[12.5px] text-subtle">
          No changes yet. These are the standard settings.
        </p>
      ) : (
        <div className="space-y-3">
          <ul className="divide-y divide-hairline">
            {shown.items.map(activityText).map((e) => (
              <li key={e.id} className="py-2.5 text-[12.5px]">
                <p className="font-medium">{e.action}</p>
                <p className="break-words">{withZoneLabels(e.detail)}</p>
                <p className="mt-0.5 text-[12px] text-subtle">
                  {e.actorName} · {fmtStampZone(e.at)}
                </p>
              </li>
            ))}
          </ul>
          {shown.total > shown.items.length && limit < MAX && (
            <Button
              size="sm"
              variant="outline"
              disabled={load.status === "loading"}
              onClick={() => setLimit((n) => Math.min(MAX, n * 2))}
            >
              Show more
            </Button>
          )}
        </div>
      )}
    </Section>
  );
}
