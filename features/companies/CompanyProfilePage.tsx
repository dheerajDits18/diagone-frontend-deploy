"use client";

import * as React from "react";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { LineTabs } from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { companyApi } from "@/lib/company-api";
import { useLoad } from "@/lib/use-load";
import type { CompanyProfile } from "@/types/domain";
import {
  CompanyProfileEditor,
  type ProfileActions,
} from "./CompanyProfileEditor";
import { describeCompanyError } from "./company-ui";
import { ReportSignerSettings } from "./ReportSignerSettings";
import { DeadlineSettingsTab } from "./settings/DeadlineSettingsTab";

const OWN: ProfileActions<CompanyProfile> = {
  update: companyApi.update,
  uploadLogo: companyApi.uploadLogo,
  removeLogo: companyApi.removeLogo,
  logoSrc: companyApi.logoSrc,
};

type Tab = "profile" | "settings";

/**
 * The company's own page: its profile, and for the owner alone its deadline settings. A tab stays
 * mounted once opened, so nothing typed is lost by looking at the other one.
 */
export function CompanyProfilePage() {
  const { roleKey } = useAuth();
  const isOwner = roleKey === "company_owner";
  const [tab, setTab] = React.useState<Tab>("profile");
  const [opened, setOpened] = React.useState(false);
  return (
    <div>
      <PageHeader title="Company profile" />
      <PageBody>
        {isOwner && (
          <LineTabs<Tab>
            className="mb-4 border-b border-hairline"
            tabs={[
              { value: "profile", label: "Profile" },
              { value: "settings", label: "Settings" },
            ]}
            value={tab}
            onChange={(t) => {
              setTab(t);
              if (t === "settings") setOpened(true);
            }}
          />
        )}
        <div hidden={tab !== "profile"}>
          <ProfileTab />
        </div>
        {isOwner && opened && (
          <div hidden={tab !== "settings"}>
            <DeadlineSettingsTab />
          </div>
        )}
      </PageBody>
    </div>
  );
}

/** The owner's own company: the logo and contact details its reports are headed with (SA13). */
function ProfileTab() {
  const profile = useLoad("company-profile", companyApi.profile);
  const { mutate } = profile;
  // Fetches again and swaps it in place, keeping the screen (and anything typed) mounted.
  const refresh = React.useCallback(async () => {
    try {
      mutate(await companyApi.profile());
    } catch {
      // Keep what is on screen; the next action reports any error.
    }
  }, [mutate]);

  const p = profile.data;
  return (
    <>
      {profile.status === "error" ? (
        <ErrorState
          message={describeCompanyError(profile.error)}
          onRetry={profile.reload}
        />
      ) : !p ? (
        <LoadingState />
      ) : (
        <div className="space-y-5">
          <div className="rounded-card border border-line-soft bg-surface shadow-card p-4">
            <p className="text-[12px] text-muted">Company name</p>
            <p className="mt-0.5 text-[15px] font-semibold text-ink">
              {p.name}
            </p>
            <p className="mt-1 text-[12px] text-subtle">
              To change the name, contact Diagone support.
            </p>
          </div>
          <CompanyProfileEditor
            company={p}
            actions={OWN}
            onSaved={mutate}
            onConflict={refresh}
          />
          <ReportSignerSettings />
        </div>
      )}
    </>
  );
}
