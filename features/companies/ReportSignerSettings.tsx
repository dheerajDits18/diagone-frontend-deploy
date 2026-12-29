"use client";

import * as React from "react";
import { Loader2, MapPin, PenLine, Stethoscope, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { DiagoneLocation, ReportSigner } from "@/types/domain";
import { ProfileCard } from "./ProfileCard";

const OPTIONS: {
  value: ReportSigner;
  label: string;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: "referring_doctor",
    label: "Referring doctor",
    detail: "The clinic's doctor reads the results and signs.",
    icon: UserRound,
  },
  {
    value: "lab_specialist",
    label: "Lab's own specialist",
    detail: "Your specialist signs; the doctor can add a diagnosis.",
    icon: Stethoscope,
  },
];

const addressLine = (l: DiagoneLocation) =>
  [l.address?.line1, l.address?.city, l.address?.state]
    .filter(Boolean)
    .join(", ");

/**
 * L1: each location chooses who signs its test reports. The referring doctor is the default; the
 * lab's specialist reads the results and signs where a location chooses it. A report keeps the signer
 * it had when its results were submitted, so a change applies to results submitted from now on.
 */
export function ReportSignerSettings() {
  const { can } = useAuth();
  const catalog = useCatalog();
  const locations = catalog.reference?.diagoneLocations ?? [];
  const [saving, setSaving] = React.useState<{
    id: string;
    to: ReportSigner;
  } | null>(null);
  if (!can("practice:admin") || !locations.length) return null;

  const change = async (l: DiagoneLocation, reportSigner: ReportSigner) => {
    if (saving || reportSigner === l.reportSigner) return;
    setSaving({ id: l.id, to: reportSigner });
    try {
      const updated = await api.patch<DiagoneLocation>(
        `diagone-locations/${l.id}/report-signer`,
        { reportSigner },
      );
      // Swap the one location in place. Reloading the whole catalog emptied it while the request
      // ran, which removed this section from the screen.
      catalog.updateLocation({
        ...l,
        reportSigner: updated?.reportSigner ?? reportSigner,
      });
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
    <ProfileCard
      icon={<PenLine />}
      title="Who signs test reports"
      description="Choose, for each location, who reads the results and signs the report. Reports already started keep the signer they had."
      bodyClassName="p-0"
    >
      <ul className="divide-y divide-line-soft">
        {locations.map((l) => {
          const address = addressLine(l);
          return (
            <li
              key={l.id}
              className="grid gap-4 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:items-center"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-subtle"
                  aria-hidden
                >
                  <MapPin className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {l.name}
                  </p>
                  {address && (
                    <p className="truncate text-[12.5px] text-subtle">
                      {address}
                    </p>
                  )}
                </div>
              </div>
              <div
                role="radiogroup"
                aria-label={`Who signs reports at ${l.name}`}
                className="grid gap-2.5 sm:grid-cols-2"
              >
                {OPTIONS.map((o) => {
                  const checked = l.reportSigner === o.value;
                  const busy = saving?.id === l.id && saving.to === o.value;
                  const Icon = o.icon;
                  return (
                    <label
                      key={o.value}
                      className={cn(
                        "relative flex items-start gap-3 rounded-ctl border p-3 transition",
                        "has-[:focus-visible]:ring-[0.2rem] has-[:focus-visible]:ring-primary/25",
                        checked
                          ? "border-primary bg-primary-soft"
                          : "border-hairline bg-surface hover:border-primary/50 hover:bg-surface-2",
                        saving
                          ? "cursor-not-allowed opacity-80"
                          : "cursor-pointer",
                      )}
                    >
                      <input
                        type="radio"
                        name={`signer-${l.id}`}
                        className="sr-only"
                        checked={checked}
                        disabled={saving !== null}
                        onChange={() => void change(l, o.value)}
                      />
                      <span
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-ctl-sm",
                          checked
                            ? "bg-primary text-white"
                            : "bg-surface-2 text-subtle",
                        )}
                        aria-hidden
                      >
                        {busy ? (
                          <Loader2 className="size-4 motion-safe:animate-spin" />
                        ) : (
                          <Icon className="size-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-ink">
                          {o.label}
                        </span>
                        <span className="mt-0.5 block text-[12px] leading-4 text-subtle">
                          {o.detail}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border-2 transition",
                          checked
                            ? "border-primary bg-primary"
                            : "border-field bg-surface",
                        )}
                        aria-hidden
                      >
                        {checked && (
                          <span className="size-1.5 rounded-full bg-white" />
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </ProfileCard>
  );
}
