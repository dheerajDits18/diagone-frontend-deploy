"use client";

import * as React from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import { Field, InfoRows } from "@/components/shared/Form";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LineTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ApiError } from "@/lib/api";
import { adminApi } from "@/lib/admin-api";
import { fmtStamp } from "@/lib/dates";
import { useLoad } from "@/lib/use-load";
import type { InvitationResult } from "@/types/auth";
import type { Company } from "@/types/domain";
import { CompanyProfileEditor } from "./CompanyProfileEditor";
import { InviteLinkDialog } from "./InviteLinkDialog";
import {
  CompanyStatusPill,
  InvitationPill,
  describeCompanyError,
  ownerName,
} from "./company-ui";

type Tab = "overview" | "owner" | "roles";

/** One company, for the Super Admin: rename, suspend or reactivate, its logo and contact details, and the owner's link (SA6 to SA8). */
export function CompanyDetail({ id }: { id: string }) {
  const company = useLoad(`company:${id}`, () => adminApi.company(id));
  const [tab, setTab] = React.useState<Tab>("overview");
  const [confirming, setConfirming] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const c = company.data;
  // Fetches the company again and swaps it in place. A full reload would show the loading state and
  // unmount the tabs, losing a one-time link on screen or what the user typed.
  const { mutate } = company;
  const refresh = React.useCallback(async () => {
    try {
      mutate(await adminApi.company(id));
    } catch {
      // Keep what is on screen; the next action reports any error.
    }
  }, [id, mutate]);

  if (company.status === "error") {
    return (
      <div>
        <PageHeader
          title="Company"
          crumbs={[{ label: "Companies", to: "companies" }]}
        />
        <ErrorState
          message={describeCompanyError(company.error)}
          onRetry={
            company.error instanceof ApiError && company.error.status === 404
              ? undefined
              : company.reload
          }
        />
      </div>
    );
  }
  if (!c) return <LoadingState />;

  const suspending = c.status === "active";
  const changeStatus = async () => {
    setBusy(true);
    try {
      const next = await adminApi.updateCompany(c.id, {
        status: suspending ? "suspended" : "active",
        version: c.version,
      });
      company.mutate(next);
      setConfirming(false);
      toast.success(
        suspending
          ? "Company suspended. Its users have been signed out."
          : "Company reactivated. Its users can sign in again.",
      );
    } catch (reason) {
      // The API client has already toasted the failure.
      if (reason instanceof ApiError && reason.code === "VERSION_CONFLICT") {
        setConfirming(false);
        void refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={c.name}
        crumbs={[{ label: "Companies", to: "companies" }, { label: c.name }]}
        meta={<CompanyStatusPill status={c.status} />}
        actions={
          <Button
            variant={suspending ? "destructive-outline" : "outline-primary"}
            onClick={() => setConfirming(true)}
          >
            {suspending ? "Suspend" : "Reactivate"}
          </Button>
        }
        tabs={
          <LineTabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "overview", label: "Overview" },
              { value: "owner", label: "Owner" },
              { value: "roles", label: "Roles" },
            ]}
          />
        }
      />
      <PageBody>
        {tab === "overview" && (
          <div className="space-y-5">
            <Overview
              company={c}
              onSaved={company.mutate}
              onConflict={refresh}
            />
            <CompanyProfileEditor
              company={c}
              actions={{
                update: (body) => adminApi.updateCompany(c.id, body),
                uploadLogo: (file) => adminApi.uploadLogo(c.id, file),
                removeLogo: () => adminApi.removeLogo(c.id),
                logoSrc: (version) => adminApi.logoSrc(c.id, version),
              }}
              onSaved={company.mutate}
              onConflict={refresh}
            />
          </div>
        )}
        {tab === "owner" && <Owner company={c} onInvited={refresh} />}
        {tab === "roles" && <Roles companyId={c.id} />}
      </PageBody>

      <Dialog
        open={confirming}
        onOpenChange={(open) => !busy && setConfirming(open)}
      >
        <DialogContent
          title={suspending ? `Suspend ${c.name}?` : `Reactivate ${c.name}?`}
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => setConfirming(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button
                variant={suspending ? "destructive" : "default"}
                onClick={changeStatus}
                disabled={busy}
              >
                {busy
                  ? suspending
                    ? "Suspending…"
                    : "Reactivating…"
                  : suspending
                    ? "Suspend"
                    : "Reactivate"}
              </Button>
            </>
          }
        >
          <p className="text-[13px] text-ink">
            {suspending
              ? `All ${c.userCount} of its users will be signed out at once and cannot sign in until you reactivate it. Its data is kept.`
              : "Its users can sign in again. Nothing else changes."}
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Overview({
  company,
  onSaved,
  onConflict,
}: {
  company: Company;
  onSaved: (c: Company) => void;
  onConflict: () => Promise<void>;
}) {
  const [name, setName] = React.useState(company.name);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const changed = name.trim() !== company.name;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Enter the company name.");
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await adminApi.updateCompany(company.id, {
          name: name.trim(),
          version: company.version,
        }),
      );
      toast.success("Company renamed.");
    } catch (reason) {
      setError(describeCompanyError(reason));
      if (reason instanceof ApiError && reason.code === "VERSION_CONFLICT")
        void onConflict();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="grid items-start gap-x-8 gap-y-4 rounded-card border border-line-soft bg-surface p-5 shadow-card lg:grid-cols-2">
      <form onSubmit={save} className="flex items-end gap-2">
        <Field
          label="Company name"
          htmlFor="company-name"
          error={error}
          className="flex-1"
        >
          <Input
            id="company-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={160}
          />
        </Field>
        <Button
          type="submit"
          disabled={!changed || busy}
          className={error ? "mb-8" : undefined}
        >
          {busy ? "Saving…" : "Save"}
        </Button>
      </form>
      <InfoRows
        rows={[
          ["Created", fmtStamp(company.createdAt)],
          [
            "Users",
            <span key="u" className="num">
              {company.userCount}
            </span>,
          ],
          [
            "Company ID",
            <span key="id" className="font-mono text-[12px]">
              {company.id}
            </span>,
          ],
        ]}
      />
    </section>
  );
}

function Owner({
  company,
  onInvited,
}: {
  company: Company;
  onInvited: () => Promise<void>;
}) {
  const [busy, setBusy] = React.useState(false);
  const [invite, setInvite] = React.useState<InvitationResult | null>(null);
  const owner = company.owner;
  if (!owner)
    return (
      <EmptyState
        icon={KeyRound}
        title="No owner"
        body="This company has no user with the owner role."
      />
    );

  const newLink = async () => {
    setBusy(true);
    try {
      setInvite(await adminApi.inviteOwner(company.id));
      void onInvited();
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="grid items-start gap-x-8 gap-y-4 rounded-card border border-line-soft bg-surface p-5 shadow-card lg:grid-cols-2">
      <InfoRows
        rows={[
          ["Name", ownerName(company)],
          ["Email", owner.email],
          ["Invitation", <InvitationPill key="i" state={owner.invitation} />],
          ...(owner.invitation === "pending" && owner.invitationExpiresAt
            ? ([["Link expires", fmtStamp(owner.invitationExpiresAt)]] as [
                string,
                string,
              ][])
            : []),
        ]}
      />
      {owner.invitation === "accepted" ? (
        <p className="text-[12.5px] text-muted">
          The owner has set a password. If they lose it, they can use Forgot
          password on the sign-in page.
        </p>
      ) : (
        <div className="space-y-2">
          <Button onClick={newLink} disabled={busy}>
            <KeyRound /> {busy ? "Creating…" : "Create new link"}
          </Button>
          <p className="text-[12px] text-subtle">
            A new link replaces the earlier one, which stops working. We email
            it to the owner when email is set up, and show it to you once.
          </p>
        </div>
      )}
      <InviteLinkDialog
        invitation={invite}
        replaced
        onClose={() => setInvite(null)}
      />
    </section>
  );
}

function Roles({ companyId }: { companyId: string }) {
  const roles = useLoad(`company-roles:${companyId}`, () =>
    adminApi.roles(companyId),
  );
  if (roles.status === "error")
    return (
      <ErrorState
        message={describeCompanyError(roles.error)}
        onRetry={roles.reload}
      />
    );
  if (!roles.data) return <LoadingState />;
  if (!roles.data.length)
    return <EmptyState icon={ShieldCheck} title="No roles" />;
  return (
    <section className="rounded-card border border-line-soft bg-surface shadow-card">
      <Table>
        <THead>
          <TR>
            <TH>Role</TH>
            <TH>Key</TH>
            <TH className="text-right">Permissions</TH>
            <TH className="text-right">Users</TH>
          </TR>
        </THead>
        <TBody>
          {roles.data.map((r) => (
            <TR key={r.key}>
              <TD className="font-medium">
                {r.label}{" "}
                <span
                  className="ml-1 text-[11px] text-subtle"
                  title={
                    r.shared
                      ? "Shared by all companies. Only a Super Admin edits it."
                      : undefined
                  }
                >
                  {r.shared ? "Built-in" : "Custom"}
                </span>
              </TD>
              <TD className="font-mono text-[12px]">{r.key}</TD>
              <TD className="num text-right">{r.permissions.length}</TD>
              <TD className="num text-right">{r.userCount}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <p className="border-t border-hairline px-3 py-2.5 text-[12px] text-subtle">
        Built-in roles are shared by all companies. A company can also make its
        own roles.
      </p>
    </section>
  );
}
