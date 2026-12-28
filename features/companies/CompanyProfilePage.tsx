"use client";

import * as React from "react";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { companyApi } from "@/lib/company-api";
import { useLoad } from "@/lib/use-load";
import type { CompanyProfile } from "@/types/domain";
import {
  CompanyProfileEditor,
  type ProfileActions,
} from "./CompanyProfileEditor";
import { describeCompanyError } from "./company-ui";
import { ReportSignerSettings } from "./ReportSignerSettings";

const OWN: ProfileActions<CompanyProfile> = {
  update: companyApi.update,
  uploadLogo: companyApi.uploadLogo,
  removeLogo: companyApi.removeLogo,
  logoSrc: companyApi.logoSrc,
};

/** The owner's own company: the logo and contact details its reports are headed with (SA13). */
export function CompanyProfilePage() {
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
    <div>
      <PageHeader title="Company profile" />
      <PageBody>
        {profile.status === "error" ? (
          <ErrorState
            message={describeCompanyError(profile.error)}
            onRetry={profile.reload}
          />
        ) : !p ? (
          <LoadingState />
        ) : (
          <div className="space-y-4">
            <div className="max-w-3xl rounded-md border border-hairline bg-surface p-4">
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
      </PageBody>
    </div>
  );
}
