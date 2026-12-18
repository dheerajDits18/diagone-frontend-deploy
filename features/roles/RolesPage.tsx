"use client";
import { navigateTo } from "@/context/Router";


import * as React from "react";
import { ChevronRight, KeyRound, Lock, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { PermissionDefinition } from "@/types/rbac";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field, SearchInput } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { LineTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PERMISSION_KEY_RULE, SCOPE_INFO, VIEW_LABEL, viewOf } from "@/lib/rbac";

type Tab = "roles" | "permissions";

/** Super Admin screen: roles and the permission catalog, both editable at runtime. */
export function RolesPage() {
  const [tab, setTab] = React.useState<Tab>("roles");
  const { can } = useAuth();
  const [newPerm, setNewPerm] = React.useState(false);
  return (
    <div>
      <PageHeader
        title="Roles & permissions"
        actions={
          tab === "roles" ? (
            <Button onClick={() => (navigateTo("role-new"))}>
              <Plus /> New role
            </Button>
          ) : can("role:manage") ? (
            <Button onClick={() => setNewPerm(true)}>
              <Plus /> New permission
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
        <NewPermissionDialog open={newPerm} onOpenChange={setNewPerm} />
      </PageBody>
    </div>
  );
}

function RolesTable() {
  const data = useData();
  const [q, setQ] = React.useState("");
  const rows = data.roles.filter((r) => !q || `${r.label} ${r.key} ${r.description}`.toLowerCase().includes(q.toLowerCase()));
  const total = data.permissions.length;
  return (
    <>
      <p className="max-w-3xl text-[12.5px] text-subtle">
        A role decides what a user can see and do. Super Admin always has every permission, including ones you add later. Built-in roles can be edited but not deleted. Switch to any role from the
        top bar to try it.
      </p>
      <div className="flex items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search roles" className="w-60" />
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
              <TR key={r.key} className="cursor-pointer hover:bg-slate-50" onClick={() => (navigateTo(`role-${r.key}`))}>
                <TD>
                  <div className="flex items-center gap-2">
                    {r.isSuperAdmin ? <ShieldCheck className="size-4 text-primary" /> : <KeyRound className="size-4 text-subtle" />}
                    <div className="min-w-0">
                      <p className="font-medium">{r.label}</p>
                      <p className="truncate text-[11.5px] text-subtle">{r.description || r.key}</p>
                    </div>
                  </div>
                </TD>
                <TD>{VIEW_LABEL[viewOf(r)]}</TD>
                <TD>{SCOPE_INFO[r.scope].label}</TD>
                <TD>{r.isSuperAdmin ? "All, always" : `${r.permissions.length} of ${total}`}</TD>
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
  const [q, setQ] = React.useState("");
  const [confirm, setConfirm] = React.useState<PermissionDefinition | null>(null);
  const rows = data.permissions.filter((p) => !q || `${p.key} ${p.label} ${p.module}`.toLowerCase().includes(q.toLowerCase()));
  const modules = [...new Set(rows.map((p) => p.module))];
  const holders = (key: string) => data.roles.filter((r) => r.isSuperAdmin || r.permissions.includes(key));
  return (
    <>
      <p className="max-w-3xl text-[12.5px] text-subtle">
        Permissions are <code className="rounded bg-slate-100 px-1">module:action</code> keys. Built-in keys are enforced by the API. Custom keys you add here can be granted to roles straight away and
        checked in code with <code className="rounded bg-slate-100 px-1">@RequirePermissions()</code>.
      </p>
      <SearchInput value={q} onChange={setQ} placeholder="Search permissions" className="w-60" />
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>Permission</TH>
              <TH>Key</TH>
              <TH>Roles with it</TH>
              <TH className="w-24" />
            </TR>
          </THead>
          <TBody>
            {modules.map((m) => (
              <React.Fragment key={m}>
                <TR>
                  <TD colSpan={4} className="bg-slate-50 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtle">
                    {m}
                  </TD>
                </TR>
                {rows
                  .filter((p) => p.module === m)
                  .map((p) => (
                    <TR key={p.key}>
                      <TD>
                        <p className="font-medium">{p.label}</p>
                        <p className="text-[11.5px] text-subtle">{p.description}</p>
                      </TD>
                      <TD>
                        <code className="text-[12px]">{p.key}</code>
                      </TD>
                      <TD className="text-[12px]">{holders(p.key).map((r) => r.shortLabel).join(", ")}</TD>
                      <TD className="text-right">
                        {p.builtIn ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-subtle">
                            <Lock className="size-3" /> Built-in
                          </span>
                        ) : (
                          <Button size="sm" variant="destructive-outline" onClick={() => setConfirm(p)}>
                            <Trash2 className="!size-3" /> Delete
                          </Button>
                        )}
                      </TD>
                    </TR>
                  ))}
              </React.Fragment>
            ))}
          </TBody>
        </Table>
      </section>
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent
          title="Delete permission?"
          description={confirm ? `${confirm.key} will be removed from every role that has it.` : undefined}
          footer={
            <>
              <Button variant="outline" onClick={() => setConfirm(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (!confirm) return;
                  data.deletePermission(confirm.key);
                  toast.success("Permission deleted", { description: confirm.key });
                  setConfirm(null);
                }}
              >
                Delete
              </Button>
            </>
          }
        >
          <p className="text-[13px] text-subtle">This cannot be undone.</p>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function NewPermissionDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (key: string) => void }) {
  const data = useData();
  const { def } = useAuth();
  const [f, setF] = React.useState({ key: "", module: "", label: "", description: "" });
  const [grant, setGrant] = React.useState<string[]>([]);
  const [tried, setTried] = React.useState(false);
  const keyError = !PERMISSION_KEY_RULE.test(f.key)
    ? "Use module:action in lower case, for example reports:export."
    : data.permissions.some((p) => p.key === f.key)
      ? "That permission already exists."
      : null;
  const errors = { key: keyError, module: f.module.trim().length < 2 ? "Enter a module name." : null, label: f.label.trim().length < 2 ? "Enter a label." : null };
  const valid = !errors.key && !errors.module && !errors.label;
  const grantable = data.roles.filter((r) => !r.isSuperAdmin && (def.isSuperAdmin || r.key !== def.key));

  const reset = () => {
    setF({ key: "", module: "", label: "", description: "" });
    setGrant([]);
    setTried(false);
  };
  const submit = () => {
    setTried(true);
    if (!valid) return;
    data.createPermission({ key: f.key, module: f.module.trim(), label: f.label.trim(), description: f.description.trim() }, grant);
    toast.success("Permission created", { description: `${f.key}${grant.length ? ` granted to ${grant.length} role(s)` : ""}` });
    onCreated?.(f.key);
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent
        title="New permission"
        description="Add a permission key that roles can be granted. Super Admin gets it automatically."
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={submit}>Create permission</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Key" htmlFor="perm-key" error={tried ? errors.key : null} hint="module:action, lower case">
            <Input
              id="perm-key"
              value={f.key}
              placeholder="reports:export"
              onChange={(e) => {
                const key = e.target.value.trim().toLowerCase();
                const mod = key.split(":")[0] ?? "";
                setF((p) => ({ ...p, key, module: p.module || !mod ? p.module : mod.charAt(0).toUpperCase() + mod.slice(1) }));
              }}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Module" htmlFor="perm-mod" error={tried ? errors.module : null}>
              <Input id="perm-mod" value={f.module} placeholder="Reports" onChange={(e) => setF({ ...f, module: e.target.value })} />
            </Field>
            <Field label="Label" htmlFor="perm-label" error={tried ? errors.label : null}>
              <Input id="perm-label" value={f.label} placeholder="Export reports" onChange={(e) => setF({ ...f, label: e.target.value })} />
            </Field>
          </div>
          <Field label="Description" htmlFor="perm-desc" optional>
            <Textarea id="perm-desc" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <Field label="Grant to roles" optional>
            <div className="flex flex-wrap gap-1.5">
              {grantable.map((r) => {
                const on = grant.includes(r.key);
                return (
                  <button
                    key={r.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setGrant((g) => (on ? g.filter((x) => x !== r.key) : [...g, r.key]))}
                    className={on ? "rounded-full border border-primary bg-primary-soft px-2.5 py-1 text-[12px] font-medium text-primary" : "rounded-full border border-hairline px-2.5 py-1 text-[12px] text-subtle hover:bg-slate-50"}
                  >
                    {r.shortLabel}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
