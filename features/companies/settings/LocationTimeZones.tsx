"use client";

import * as React from "react";
import { toast } from "sonner";
import { Section } from "@/components/shared/Section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCatalog } from "@/context/Catalog";
import { deadlinesApi } from "@/lib/deadlines-api";
import { zoneLabel } from "@/lib/deadlines";
import type { DeadlineSettings, LocationTimeZone } from "@/types/domain";

export function LocationTimeZones({
  settings,
  onSaved,
}: {
  settings: DeadlineSettings;
  onSaved: (s: DeadlineSettings) => void;
}) {
  const catalog = useCatalog();
  const [saving, setSaving] = React.useState<string | null>(null);

  const change = async (l: LocationTimeZone, timeZone: string) => {
    if (saving || timeZone === l.timeZone) return;
    setSaving(l.id);
    try {
      onSaved(await deadlinesApi.setTimeZone(l.id, timeZone));
      catalog.reload();
      toast.success("Time zone changed", {
        description: `${l.name}: applies to deadlines set from now on.`,
      });
    } catch {
      // The API client has already shown the message.
    } finally {
      setSaving(null);
    }
  };

  return (
    <Section title="Location time zones">
      <div className="space-y-3">
        <p className="text-[12.5px] text-muted">
          Please check each one: locations added before this setting are on
          Central Time. A change is saved at once and applies to deadlines set
          from now on.
        </p>
        {settings.locations.length ? (
          <ul className="divide-y divide-hairline">
            {settings.locations.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <span className="text-[13px] font-medium">
                  {l.name}, {l.state}
                </span>
                <Select
                  value={l.timeZone}
                  onValueChange={(v) => void change(l, v)}
                  disabled={saving !== null}
                >
                  <SelectTrigger
                    className="w-56"
                    aria-label={`Time zone of ${l.name}`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {settings.timeZones.map((z) => (
                      <SelectItem key={z} value={z}>
                        {zoneLabel(z)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-subtle">No locations yet.</p>
        )}
      </div>
    </Section>
  );
}
