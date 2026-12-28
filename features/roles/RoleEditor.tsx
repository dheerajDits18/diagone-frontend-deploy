"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import { Lock, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Permission, RoleDefinition, RoleScope } from "@/types/rbac";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Section, Banner } from "@/components/shared/Section";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  ROLE_KEY_RULE,
  SCOPE_INFO,
  VIEW_LABEL,
  personaForCustomRole,
  viewForScope,
  viewOf,
  shownPermissions,
  HIDDEN_PERMISSIONS,
} from "@/lib/rbac";
import { cn } from "@/lib/utils";

const SCOPES: RoleScope[] = ["practice", "assigned", "location", "all"];

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^[^a-z]+/, "")
    .slice(0, 40);

/** Create or edit a role: details, data scope and a permission picker grouped by module. */
export function RoleEditor({ roleKey }: { roleKey?: string }) {
  const data = useData();
  const permissions = shownPermissions(data.permissions);
  const { def: me } = useAuth();
  const existing = roleKey
    ? data.roles.find((r) => r.key === roleKey)
    : undefined;
  const isNew = !existing;
  const locked = Boolean(existing?.isSuperAdmin);

  const [f, setF] = React.useState(() => ({
    key: existing?.key ?? "",
    label: existing?.label ?? "",
    shortLabel: existing?.shortLabel ?? "",
    description: existing?.description ?? "",
    scope: existing?.scope ?? ("all" as RoleScope),
    permissions: [...(existing?.permissions ?? [])] as Permission[],
  }));
  const [keyTouched, setKeyTouched] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const assignedUsers = existing
    ? data.users.filter((u) => u.roleKey === existing.key)
    : [];
  const canGrant = (p: Permission) =>
    me.isSuperAdmin || me.permissions.includes(p);
  const modules = [...new Set(permissions.map((p) => p.module))];

  const errors = {
    key: !isNew
      ? null
      : !ROLE_KEY_RULE.test(f.key)
        ? "2 to 40 lower-case letters, digits or underscores, starting with a letter."
        : data.roles.some((r) => r.key === f.key)
          ? "A role with this key already exists."
          : null,
    label: f.label.trim().length < 2 ? "Enter a role name." : null,
  };
  const valid = !errors.key && !errors.label;
  const dirty =
    isNew ||
    (existing &&
      (existing.label !== f.label ||
        existing.shortLabel !== f.shortLabel ||
        existing.description !== f.description ||
        existing.scope !== f.scope ||
        existing.permissions.length !== f.permissions.length ||
        existing.permissions.some((p) => !f.permissions.includes(p))));

  const toggle = (p: Permission, on: boolean) =>
    setF((s) => ({
      ...s,
      permissions: on
        ? [...s.permissions, p]
        : s.permissions.filter((x) => x !== p),
    }));
  const toggleModule = (m: string, on: boolean) =>
    setF((s) => {
      const keys = permissions
        .filter((p) => p.module === m && canGrant(p.key))
        .map((p) => p.key);
      return {
        ...s,
        permissions: on
          ? [...new Set([...s.permissions, ...keys])]
          : s.permissions.filter((x) => !keys.includes(x)),
      };
    });

  const save = () => {
    setTried(true);
    if (!valid || locked) return;
    const label = f.label.trim();
    const shortLabel = f.shortLabel.trim() || label;
    if (isNew) {
      const role: RoleDefinition = {
        key: f.key,
        label,
        shortLabel,
        description: f.description.trim(),
        scope: f.scope,
        permissions: f.permissions,
        home: "dashboard",
        persona: personaForCustomRole(label, f.scope, f.permissions),
        kind: f.scope === "practice" ? "practice" : "operator",
        isSuperAdmin: false,
        shared: false,
        builtIn: false,
      };
      data.createRole(role);
      toast.success("Role created", {
        description: `${label} with ${f.permissions.length} permission(s).`,
      });
      navigateTo(`role-${f.key}`);
    } else {
      data.updateRole(existing.key, {
        label,
        shortLabel,
        description: f.description.trim(),
        scope: f.scope,
        permissions: f.permissions,
        ...(existing.builtIn
          ? {}
          : {
              persona: {
                ...existing.persona,
                ...personaForCustomRole(label, f.scope, f.permissions),
                name: existing.persona.name,
              },
            }),
      });
      toast.success("Role saved", {
        description:
          "Users with this role get the change on their next request.",
      });
    }
  };

  const view =
    existing && (existing.builtIn || existing.isSuperAdmin)
      ? viewOf(existing)
      : viewForScope(f.scope, f.permissions);

  return (
    <div>
      <PageHeader
        title={isNew ? "New role" : existing.label}
        crumbs={[
          { label: "Roles & permissions", to: "roles" },
          { label: isNew ? "New role" : existing.label },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {existing && !existing.builtIn && (
              <Button
                variant="destructive-outline"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 /> Delete
              </Button>
            )}
            {!locked && (
              <Button onClick={save} disabled={!dirty}>
                {isNew ? "Create role" : "Save changes"}
              </Button>
            )}
          </div>
        }
      />
      <PageBody>
        {locked && (
          <Banner
            tone="info"
            icon={<ShieldCheck className="mt-0.5 size-4 text-primary" />}
            title="Super Admin has every permission"
          >
            This role passes every permission check, including permissions
            created later, and sees every record. It cannot be edited or
            deleted, and at least one active Super Admin must remain.
          </Banner>
        )}

        <Section title="Details">
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              label="Role name"
              htmlFor="role-label"
              error={tried ? errors.label : null}
            >
              <Input
                id="role-label"
                value={f.label}
                disabled={locked}
                placeholder="Billing clerk"
                onChange={(e) => {
                  const label = e.target.value;
                  setF((s) => ({
                    ...s,
                    label,
                    key: isNew && !keyTouched ? slug(label) : s.key,
                  }));
                }}
              />
            </Field>
            <Field
              label="Key"
              htmlFor="role-key"
              error={tried ? errors.key : null}
              hint={isNew ? "Used by the API. Cannot change later." : undefined}
            >
              <Input
                id="role-key"
                value={f.key}
                disabled={!isNew}
                placeholder="billing_clerk"
                onChange={(e) => {
                  setKeyTouched(true);
                  setF({ ...f, key: e.target.value.toLowerCase() });
                }}
              />
            </Field>
            <Field
              label="Short label"
              htmlFor="role-short"
              optional
              hint="Shown in tight spaces such as the activity log."
            >
              <Input
                id="role-short"
                value={f.shortLabel}
                disabled={locked}
                placeholder="Billing"
                onChange={(e) => setF({ ...f, shortLabel: e.target.value })}
              />
            </Field>
            <Field label="Description" htmlFor="role-desc" optional>
              <Textarea
                id="role-desc"
                rows={2}
                value={f.description}
                disabled={locked}
                onChange={(e) => setF({ ...f, description: e.target.value })}
              />
            </Field>
          </div>
          {existing && (
            <p className="mt-3 text-[12px] text-subtle">
              {assignedUsers.length
                ? `${assignedUsers.length} user(s) have this role.`
                : "No users have this role yet."}{" "}
              Portal: {VIEW_LABEL[view]}.
            </p>
          )}
        </Section>

        <Section title="Data scope">
          <div className="grid gap-2 md:grid-cols-2">
            {SCOPES.map((s) => (
              <label
                key={s}
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 rounded-md border p-3",
                  f.scope === s
                    ? "border-primary bg-primary-soft/50"
                    : "border-hairline hover:bg-slate-50",
                  (locked || existing?.builtIn) && "cursor-default opacity-80",
                )}
              >
                <input
                  type="radio"
                  name="scope"
                  className="mt-0.5 accent-[#0b6a9a]"
                  checked={f.scope === s}
                  disabled={locked || existing?.builtIn}
                  onChange={() => setF({ ...f, scope: s })}
                />
                <span>
                  <span className="block text-[13px] font-medium">
                    {SCOPE_INFO[s].label}
                  </span>
                  <span className="block text-[12px] text-subtle">
                    {SCOPE_INFO[s].description}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-subtle">
            Portal: {VIEW_LABEL[view]}.
            {existing?.builtIn && !locked
              ? " Built-in roles keep their scope."
              : ""}
          </p>
        </Section>

        <Section
          title={`Permissions${locked ? "" : ` (${f.permissions.filter((k) => !HIDDEN_PERMISSIONS.has(k)).length} of ${permissions.length})`}`}
        >
          <div className="grid gap-3 lg:grid-cols-2">
            {modules.map((m) => {
              const perms = permissions.filter((p) => p.module === m);
              const grantable = perms.filter((p) => canGrant(p.key));
              const allOn =
                locked ||
                (grantable.length > 0 &&
                  grantable.every((p) => f.permissions.includes(p.key)));
              return (
                <div key={m} className="rounded-md border border-hairline">
                  <label className="flex items-center gap-2 border-b border-hairline bg-slate-50 px-3 py-2 text-[12.5px] font-semibold">
                    <input
                      type="checkbox"
                      className="size-3.5 accent-[#0b6a9a]"
                      checked={allOn}
                      disabled={locked || !grantable.length}
                      onChange={(e) => toggleModule(m, e.target.checked)}
                    />
                    {m}
                  </label>
                  <ul className="divide-y divide-hairline">
                    {perms.map((p) => {
                      const grantableP = canGrant(p.key);
                      return (
                        <li key={p.key}>
                          <label
                            className={cn(
                              "flex items-start gap-2 px-3 py-2",
                              locked || !grantableP
                                ? "cursor-default"
                                : "cursor-pointer hover:bg-slate-50",
                            )}
                          >
                            <input
                              type="checkbox"
                              className="mt-0.5 size-3.5 accent-[#0b6a9a]"
                              checked={locked || f.permissions.includes(p.key)}
                              disabled={locked || !grantableP}
                              onChange={(e) => toggle(p.key, e.target.checked)}
                            />
                            <span className="min-w-0">
                              <span className="flex items-center gap-1.5 text-[12.5px] font-medium">
                                {p.label}
                                {!grantableP && !locked && (
                                  <Lock
                                    className="size-3 text-subtle"
                                    aria-label="You do not hold this permission"
                                  />
                                )}
                              </span>
                              <span className="block text-[11.5px] text-subtle">
                                <code>{p.key}</code> · {p.description}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
          {!me.isSuperAdmin && !locked && (
            <p className="mt-2 text-[12px] text-subtle">
              You can only grant permissions your own role holds.
            </p>
          )}
        </Section>
      </PageBody>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent
          title="Delete role?"
          description={
            existing
              ? `${existing.label} will be removed.${assignedUsers.length ? ` ${assignedUsers.length} user(s) lose this role and need a new one.` : ""}`
              : undefined
          }
          footer={
            <>
              <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (!existing) return;
                  data.deleteRole(existing.key);
                  toast.success("Role deleted", {
                    description: existing.label,
                  });
                  setConfirmDelete(false);
                  navigateTo("roles");
                }}
              >
                Delete role
              </Button>
            </>
          }
        >
          <p className="text-[13px] text-subtle">
            The API refuses this while users still have the role. This cannot be
            undone.
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
