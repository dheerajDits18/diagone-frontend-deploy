"use client";

import * as React from "react";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { describeApiError } from "@/lib/api";
import { deadlinesApi } from "@/lib/deadlines-api";
import { useLoad } from "@/lib/use-load";
import type { DeadlineSettings } from "@/types/domain";
import { ClosedDays } from "./ClosedDays";
import { DeadlineRulesForm } from "./DeadlineRulesForm";
import { LocationTimeZones } from "./LocationTimeZones";
import { SettingsHistory } from "./SettingsHistory";

/** What only the company owner sets: deadlines, closed days and time zones, with who changed what. */
export function DeadlineSettingsTab() {
  const settings = useLoad("company-deadlines", deadlinesApi.settings);
  const { mutate } = settings;
  const [changes, setChanges] = React.useState(0);
  const onSaved = (next: DeadlineSettings) => {
    mutate(next);
    setChanges((n) => n + 1);
  };
  /** After someone else's change: fetch again without losing the screen. */
  const refresh = async () => {
    try {
      onSaved(await deadlinesApi.settings());
    } catch {
      // Keep what is on screen; the next action reports any error.
    }
  };

  const s = settings.data;
  if (settings.status === "error")
    return (
      <ErrorState
        message={describeApiError(settings.error)}
        onRetry={settings.reload}
      />
    );
  if (!s) return <LoadingState />;
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <DeadlineRulesForm
        key={s.version}
        settings={s}
        onSaved={onSaved}
        onConflict={refresh}
      />
      <ClosedDays settings={s} onSaved={onSaved} />
      <LocationTimeZones settings={s} onSaved={onSaved} />
      <SettingsHistory changes={changes} />
    </div>
  );
}
