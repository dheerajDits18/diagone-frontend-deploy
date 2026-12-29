"use client";

import * as React from "react";
import { Building2, Plus } from "lucide-react";
import { navigateTo, RouteLink } from "@/context/Router";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ChartCard, GroupTitle } from "@/features/dashboard/DashboardKit";
import { CreateCompanyDialog } from "@/features/companies/CreateCompanyDialog";
import { InviteLinkDialog } from "@/features/companies/InviteLinkDialog";
import {
  CompanyStatusPill,
  InvitationPill,
  describeCompanyError,
  ownerName,
} from "@/features/companies/company-ui";
import { ScreenSwitches } from "./ScreenSwitches";
import { activityText } from "@/lib/activity-text";
import { adminApi } from "@/lib/admin-api";
import { fmtStamp, fmtStampZone } from "@/lib/dates";
import { useLoad } from "@/lib/use-load";
import type { InvitationResult } from "@/types/auth";

function Tile({
  title,
  value,
  to,
}: {
  title: string;
  value: number;
  to: string;
}) {
  return (
    <ChartCard title={title} to={to}>
      <p className="num py-2 text-center text-[34px] font-semibold leading-none text-ink">
        {value}
      </p>
    </ChartCard>
  );
}

/** The Super Admin's home: company counts and platform events. Never patients or orders (D2). */
export function PlatformDashboard() {
  const overview = useLoad("overview", () => adminApi.overview());
  const [creating, setCreating] = React.useState(false);
  const [invite, setInvite] = React.useState<InvitationResult | null>(null);
  const o = overview.data;
  const events = (o?.activity ?? []).map(activityText);

  if (!o && overview.status !== "error")
    return <LoadingState variant="dashboard" />;

  return (
    <div>
      <PageHeader
        title="Platform dashboard"
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> New company
          </Button>
        }
      />
      <PageBody>
        {overview.status === "error" ? (
          <ErrorState
            message={describeCompanyError(overview.error)}
            onRetry={overview.reload}
          />
        ) : !o ? null : o.companies.total === 0 ? (
          <EmptyState
            icon={Building2}
            title="No companies yet"
            body="Create your first company. You will get a set-password link to send to its owner."
            action={
              <Button onClick={() => setCreating(true)}>
                <Plus /> Create your first company
              </Button>
            }
            className="py-24"
          />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Tile
                title="Companies"
                value={o.companies.total}
                to="companies"
              />
              <Tile
                title="Active"
                value={o.companies.active}
                to="companies-active"
              />
              <Tile
                title="Suspended"
                value={o.companies.suspended}
                to="companies-suspended"
              />
              <Tile
                title="Owner invites pending"
                value={o.ownerInvitationsPending}
                to="companies-pending"
              />
            </div>

            <div className="flex items-center justify-between">
              <GroupTitle>Recent companies</GroupTitle>
              <RouteLink
                to="companies"
                className="text-[12.5px] font-semibold text-primary hover:underline"
              >
                View all
              </RouteLink>
            </div>
            <section className="rounded-md border border-hairline bg-surface">
              <Table>
                <THead>
                  <TR>
                    <TH>Name</TH>
                    <TH>Owner</TH>
                    <TH className="text-right">Users</TH>
                    <TH>Status</TH>
                    <TH>Created</TH>
                  </TR>
                </THead>
                <TBody>
                  {o.recentCompanies.map((c) => (
                    <TR
                      key={c.id}
                      className="cursor-pointer hover:bg-slate-50"
                      onClick={() => navigateTo(`company-${c.id}`)}
                    >
                      <TD className="font-medium">
                        <RouteLink
                          to={`company-${c.id}`}
                          className="hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {c.name}
                        </RouteLink>
                      </TD>
                      <TD>
                        <span className="flex items-center gap-2">
                          {ownerName(c)}{" "}
                          {c.owner && (
                            <InvitationPill state={c.owner.invitation} />
                          )}
                        </span>
                      </TD>
                      <TD className="num text-right">{c.userCount}</TD>
                      <TD>
                        <CompanyStatusPill status={c.status} />
                      </TD>
                      <TD className="whitespace-nowrap text-muted">
                        {fmtStamp(c.createdAt)}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </section>

            <GroupTitle>Platform activity</GroupTitle>
            <section className="rounded-md border border-hairline bg-surface">
              {events.length === 0 ? (
                <EmptyState icon={Building2} title="No platform activity yet" />
              ) : (
                <ul className="divide-y divide-hairline">
                  {events.map((e) => (
                    <li
                      key={e.id}
                      className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2.5 text-[12.5px]"
                    >
                      <time
                        dateTime={e.at}
                        className="num w-52 shrink-0 text-muted"
                      >
                        {fmtStampZone(e.at)}
                      </time>
                      <span
                        className={
                          e.category === "access_refused"
                            ? "font-semibold text-rose-700"
                            : "font-semibold text-ink"
                        }
                      >
                        {e.action}
                      </span>
                      <span
                        className="min-w-0 flex-1 truncate text-muted"
                        title={e.detail}
                      >
                        {e.detail}
                      </span>
                      <span className="text-subtle">
                        by {e.actorName} ({e.actorRole})
                        {e.companyName ? `, ${e.companyName}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
        <ScreenSwitches />
      </PageBody>
      <CreateCompanyDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(result) => {
          setCreating(false);
          setInvite(result.invitation);
          overview.reload();
        }}
      />
      <InviteLinkDialog invitation={invite} onClose={() => setInvite(null)} />
    </div>
  );
}
