"use client";

import * as React from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { RadioGroup } from "@/components/shared/Form";
import { Section } from "@/components/shared/Section";
import { api } from "@/lib/api";
import type { DiagoneLocation, ReportSigner } from "@/types/domain";

const OPTIONS: { value: ReportSigner; label: string }[] = [
  { value: "referring_doctor", label: "Referring doctor" },
  { value: "lab_specialist", label: "Lab's own specialist" },
];

/**
 * L1: each location chooses who signs its test reports. The referring doctor is the default; the
 * lab's specialist reads the results and signs where a location chooses it. A report keeps the signer
 * it had when its results were submitted, so a change applies to results submitted from now on.
 */
export function ReportSignerSettings() {
  const { can } = useAuth();
  const catalog = useCatalog();
  const locations = catalog.reference?.diagoneLocations ?? [];
  const [saving, setSaving] = React.useState<string | null>(null);
  if (!can("practice:admin") || !locations.length) return null;

  const change = async (l: DiagoneLocation, reportSigner: ReportSigner) => {
    if (saving || reportSigner === l.reportSigner) return;
    setSaving(l.id);
    try {
      await api.patch<DiagoneLocation>(
        `diagone-locations/${l.id}/report-signer`,
        { reportSigner },
      );
      catalog.reload();
      toast.success("Report signer changed", {
        description: `${l.name}: applies to results submitted from now on.`,
      });
    } catch {
      // The API client has already shown the message.
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="max-w-3xl">
      <Section title="Who signs test reports">
        <div className="space-y-4">
          <p className="text-[12.5px] text-muted">
            Choose, for each location, who reads the results and signs the
            report. Where the lab&apos;s specialist signs, the referring doctor
            sees the signed report and can add their own diagnosis. Reports
            already started keep the signer they had.
          </p>
          <ul className="divide-y divide-hairline">
            {locations.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <span className="text-[13px] font-medium">{l.name}</span>
                <RadioGroup
                  value={l.reportSigner}
                  onChange={(v) => void change(l, v)}
                  options={OPTIONS}
                  disabled={saving !== null}
                  name={`signer-${l.id}`}
                />
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </div>
  );
}
