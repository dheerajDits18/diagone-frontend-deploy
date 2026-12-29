"use client";

import * as React from "react";
import { toast } from "sonner";
import { Toggle } from "@/components/shared/Form";
import { ErrorState } from "@/components/shared/LoadState";
import { Skeleton } from "@/components/ui/skeleton";
import { GroupTitle } from "@/features/dashboard/DashboardKit";
import { describeCompanyError } from "@/features/companies/company-ui";
import { adminApi } from "@/lib/admin-api";
import { useLoad } from "@/lib/use-load";
import { PLATFORM_FEATURES, type PlatformFeature } from "@/types/domain";

const SCREENS: Record<PlatformFeature, { label: string; body: string }> = {
  fax: {
    label: "Fax",
    body: "The Fax page, and creating an order from a fax.",
  },
  invoice: { label: "Invoice", body: "The Invoice page." },
};

/** Shows or hides the unfinished Fax and Invoice screens for every company at once (SA14). */
export function ScreenSwitches() {
  const features = useLoad("features", () => adminApi.features());
  const [busy, setBusy] = React.useState(false);
  const on = features.data;

  const change = async (key: PlatformFeature, value: boolean) => {
    setBusy(true);
    try {
      features.mutate(await adminApi.updateFeatures({ [key]: value }));
      toast.success(
        `${SCREENS[key].label} is ${value ? "on" : "off"} for every company. Signed-in users see the change after they reload the page.`,
      );
    } catch {
      // The API client has already toasted the failure; the switch keeps its saved value.
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <GroupTitle>Unfinished screens</GroupTitle>
      <section className="rounded-md border border-hairline bg-surface">
        <p className="border-b border-hairline px-4 py-2.5 text-[12.5px] text-muted">
          These screens still show made-up sample data, the same for every
          company. Keep them off for real use.
        </p>
        {features.status === "error" ? (
          <ErrorState
            message={describeCompanyError(features.error)}
            onRetry={features.reload}
          />
        ) : (
          <ul className="divide-y divide-hairline">
            {PLATFORM_FEATURES.map((key) => (
              <li
                key={key}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div>
                  <p className="text-[13px] font-semibold text-ink">
                    {SCREENS[key].label}
                  </p>
                  <p className="text-[12px] text-muted">{SCREENS[key].body}</p>
                </div>
                {on ? (
                  <Toggle
                    checked={on[key]}
                    disabled={busy}
                    onChange={(value) => void change(key, value)}
                    label={`${SCREENS[key].label} for every company`}
                  />
                ) : (
                  <Skeleton className="h-4 w-7 rounded-full" />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
