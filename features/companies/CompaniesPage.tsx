"use client";

import * as React from "react";
import { Building2, Plus } from "lucide-react";
import { navigateTo, RouteLink } from "@/context/Router";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterSelect, SearchInput } from "@/components/shared/Form";
import { ErrorState } from "@/components/shared/LoadState";
import { TableSkeleton } from "@/components/shared/PageSkeleton";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Pagination } from "@/components/shared/Pagination";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { adminApi, type CompanyQuery } from "@/lib/admin-api";
import { fmtStamp } from "@/lib/dates";
import { useLoad } from "@/lib/use-load";
import type { InvitationResult } from "@/types/auth";
import type { CompanyStatus, InvitationState } from "@/types/domain";
import { CreateCompanyDialog } from "./CreateCompanyDialog";
import { InviteLinkDialog } from "./InviteLinkDialog";
import { CompanyStatusPill, InvitationPill, describeCompanyError, ownerName } from "./company-ui";

const PAGE_SIZE = 20;

/** Route parameter from a dashboard tile: "companies-suspended", "companies-pending". */
function initialFilters(filter?: string): { status: CompanyStatus | "all"; invitation: InvitationState | "all" } {
  if (filter === "active" || filter === "suspended") return { status: filter, invitation: "all" };
  if (filter === "pending" || filter === "accepted" || filter === "expired") return { status: "all", invitation: filter };
  return { status: "all", invitation: "all" };
}

/** Every company on the platform, for the Super Admin (SA6). Counts only: no patients or orders (D2). */
export function CompaniesPage({ filter }: { filter?: string }) {
  const start = initialFilters(filter);
  const [q, setQ] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<string>(start.status);
  const [invitation, setInvitation] = React.useState<string>(start.invitation);
  const [page, setPage] = React.useState(1);
  const [creating, setCreating] = React.useState(false);
  const [invite, setInvite] = React.useState<InvitationResult | null>(null);

  // Search after a short pause in typing, not on every key.
  React.useEffect(() => {
    const id = window.setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(id);
  }, [q]);

  const query: CompanyQuery = {
    q: search || undefined,
    status: status === "all" ? undefined : (status as CompanyStatus),
    invitation: invitation === "all" ? undefined : (invitation as InvitationState),
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  };
  const list = useLoad(JSON.stringify(query), () => adminApi.companies(query));
  const filtered = !!search || status !== "all" || invitation !== "all";

  return (
    <div>
      <PageHeader
        title="Companies"
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> New company
          </Button>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="Search company name" className="w-64" />
          <FilterSelect
            label="Status"
            value={status}
            onChange={(v) => (setStatus(v), setPage(1))}
            options={[
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "suspended", label: "Suspended" },
            ]}
          />
          <FilterSelect
            label="Owner invite"
            value={invitation}
            onChange={(v) => (setInvitation(v), setPage(1))}
            options={[
              { value: "all", label: "All" },
              { value: "pending", label: "Pending" },
              { value: "accepted", label: "Accepted" },
              { value: "expired", label: "Expired" },
            ]}
          />
        </div>
        <section className="rounded-card border border-line-soft bg-surface shadow-card">
          {list.status === "error" ? (
            <ErrorState message={describeCompanyError(list.error)} onRetry={list.reload} />
          ) : !list.data ? (
            <TableSkeleton rows={6} />
          ) : list.data.items.length === 0 ? (
            filtered ? (
              <EmptyState icon={Building2} title="No companies match" body="Change the search or the filters." />
            ) : (
              <EmptyState icon={Building2} title="No companies yet" body="Create the first company and send its owner the set-password link." action={<Button onClick={() => setCreating(true)}><Plus /> New company</Button>} />
            )
          ) : (
            <>
              <Table>
                <THead>
                  <TR>
                    <TH>Name</TH>
                    <TH>Owner</TH>
                    <TH>Owner email</TH>
                    <TH>Invite</TH>
                    <TH className="text-right">Users</TH>
                    <TH>Status</TH>
                    <TH>Created</TH>
                  </TR>
                </THead>
                <TBody>
                  {list.data.items.map((c) => (
                    <TR key={c.id} className="cursor-pointer hover:bg-surface-2" onClick={() => navigateTo(`company-${c.id}`)}>
                      <TD className="font-medium">
                        <RouteLink to={`company-${c.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                          {c.name}
                        </RouteLink>
                      </TD>
                      <TD>{ownerName(c)}</TD>
                      <TD>{c.owner?.email ?? "—"}</TD>
                      <TD>{c.owner ? <InvitationPill state={c.owner.invitation} /> : "—"}</TD>
                      <TD className="num text-right">{c.userCount}</TD>
                      <TD>
                        <CompanyStatusPill status={c.status} />
                      </TD>
                      <TD className="whitespace-nowrap text-muted">{fmtStamp(c.createdAt)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <Pagination page={page} pages={Math.max(1, Math.ceil(list.data.total / PAGE_SIZE))} setPage={setPage} total={list.data.total} pageSize={PAGE_SIZE} />
            </>
          )}
        </section>
      </PageBody>
      <CreateCompanyDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(result) => {
          setCreating(false);
          setInvite(result.invitation);
          list.reload();
        }}
      />
      <InviteLinkDialog invitation={invite} onClose={() => setInvite(null)} />
    </div>
  );
}
