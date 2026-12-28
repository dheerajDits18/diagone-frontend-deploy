"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import { ChevronRight, KeyRound, Plus, ShieldCheck } from "lucide-react";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { LineTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  SCOPE_INFO,
  VIEW_LABEL,
  viewOf,
  shownPermissions,
  HIDDEN_PERMISSIONS,
} from "@/lib/rbac";

type Tab = "roles" | "permissions";

/** Roles and the permission catalog. The catalog is fixed in code; roles are editable. */
export function RolesPage() {
  const [tab, setTab] = React.useState<Tab>("roles");
  return (
    <div>
      <PageHeader
        title="Roles & permissions"
        actions={
          tab === "roles" ? (
            <Button onClick={() => navigateTo("role-new")}>
              <Plus /> New role
            </Button>
          ) : null
        }
        tabs={
          <LineTabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "roles", label: "Roles" },
              { value: "permissions", label: "Permissions" },
            ]}
          />
        }
      />
      <PageBody>
        {tab === "roles" ? <RolesTable /> : <PermissionsTable />}
      </PageBody>
    </div>
  );
}

function RolesTable() {
  const data = useData();
  const permissions = shownPermissions(data.permissions);
  const [q, setQ] = React.useState("");
  const rows = data.roles.filter(
    (r) =>
      !q ||
      `${r.label} ${r.key} ${r.description}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const total = permissions.length;
  return (
    <>
      <p className="max-w-3xl text-[12.5px] text-subtle">
        A role decides what a user can see and do. Super Admin holds only the
        platform permissions. Built-in roles can be edited but not deleted.
        Switch to any role from the top bar to try it.
      </p>
      <div className="flex items-center gap-2">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search roles"
          className="w-60"
        />
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>Role</TH>
              <TH>Portal</TH>
              <TH>Data scope</TH>
              <TH>Permissions</TH>
              <TH>Type</TH>
              <TH className="w-8" />
            </TR>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR
                key={r.key}
                className="cursor-pointer hover:bg-slate-50"
                onClick={() => navigateTo(`role-${r.key}`)}
              >
                <TD>
                  <div className="flex items-center gap-2">
                    {r.isSuperAdmin ? (
                      <ShieldCheck className="size-4 text-primary" />
                    ) : (
                      <KeyRound className="size-4 text-subtle" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium">{r.label}</p>
                      <p className="truncate text-[11.5px] text-subtle">
                        {r.description || r.key}
                      </p>
                    </div>
                  </div>
                </TD>
                <TD>{VIEW_LABEL[viewOf(r)]}</TD>
                <TD>{SCOPE_INFO[r.scope].label}</TD>
                <TD>{`${r.permissions.filter((k) => !HIDDEN_PERMISSIONS.has(k)).length} of ${total}`}</TD>
                <TD>
                  {r.isSuperAdmin ? (
                    <Pill tone="violet">Super Admin</Pill>
                  ) : r.builtIn ? (
                    <Pill tone="neutral">Built-in</Pill>
                  ) : (
                    <Pill tone="blue">Custom</Pill>
                  )}
                </TD>
                <TD>
                  <ChevronRight className="size-4 text-subtle" />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </section>
    </>
  );
}

function PermissionsTable() {
  const data = useData();
  const permissions = shownPermissions(data.permissions);
  const [q, setQ] = React.useState("");
  const rows = permissions.filter(
    (p) =>
      !q ||
      `${p.key} ${p.label} ${p.module}`.toLowerCase().includes(q.toLowerCase()),
  );
  const modules = [...new Set(rows.map((p) => p.module))];
  const holders = (key: string) =>
    data.roles.filter((r) => r.permissions.includes(key));
  return (
    <>
      <p className="max-w-3xl text-[12.5px] text-subtle">
        Permissions are{" "}
        <code className="rounded bg-slate-100 px-1">module:action</code> keys.
        The list is fixed in the API&apos;s code, which enforces every key.
      </p>
      <SearchInput
        value={q}
        onChange={setQ}
        placeholder="Search permissions"
        className="w-60"
      />
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>Permission</TH>
              <TH>Key</TH>
              <TH>Roles with it</TH>
            </TR>
          </THead>
          <TBody>
            {modules.map((m) => (
              <React.Fragment key={m}>
                <TR>
                  <TD
                    colSpan={3}
                    className="bg-slate-50 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtle"
                  >
                    {m}
                  </TD>
                </TR>
                {rows
                  .filter((p) => p.module === m)
                  .map((p) => (
                    <TR key={p.key}>
                      <TD>
                        <p className="font-medium">{p.label}</p>
                        <p className="text-[11.5px] text-subtle">
                          {p.description}
                        </p>
                      </TD>
                      <TD>
                        <code className="text-[12px]">{p.key}</code>
                      </TD>
                      <TD className="text-[12px]">
                        {holders(p.key)
                          .map((r) => r.shortLabel)
                          .join(", ")}
                      </TD>
                    </TR>
                  ))}
              </React.Fragment>
            ))}
          </TBody>
        </Table>
      </section>
    </>
  );
}
