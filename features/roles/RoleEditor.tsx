"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import { Copy, Lock, ShieldCheck, Trash2 } from "lucide-react";
import type {
  Permission,
  PermissionDefinition,
  RoleDefinition,
  RoleScope,
} from "@/types/rbac";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Section, Banner } from "@/components/shared/Section";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { NotFound } from "@/components/layout/AccessDenied";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { adminApi, type RoleWithCount } from "@/lib/admin-api";
import { describeApiError } from "@/lib/api";
import {
  SCOPE_INFO,
  VIEW_LABEL,
  viewForScope,
  viewOf,
  HIDDEN_PERMISSIONS,
} from "@/lib/rbac";
import {
  companyPermissions,
  isOwnRole,
  notHeld,
  scopeFits,
} from "@/lib/role-rules";
import { homeOf } from "@/lib/routes";
import { useLoad } from "@/lib/use-load";
import { CopyRoleDialog } from "./CopyRoleDialog";
import { roleErrors, slug } from "./role-form";
import { cn } from "@/lib/utils";

const SCOPES: RoleScope[] = ["practice", "assigned", "location", "all"];

/** Loads the company's roles and the permission catalog, then opens the role, or an empty form for a new one. */
export function RoleEditor({ roleKey }: { roleKey?: string }) {
  const load = useLoad(`role-editor:${roleKey ?? ""}`, async () => {
    const [roles, permissions] = await Promise.all([
      adminApi.roles(),
      adminApi.permissions(),
    ]);
    return { roles, permissions };
  });
  if (load.status === "error")
    return (
      <ErrorState
        message={describeApiError(load.error, "The role could not be loaded.")}
        onRetry={load.reload}
      />
    );
  if (!load.data) return <LoadingState />;
  const { roles, permissions } = load.data;
  const existing = roles.find((r) => r.key === roleKey);
  if (roleKey && !existing) return <NotFound />;
  return (
    <RoleForm
      existing={existing}
      roles={roles}
      catalog={permissions}
      onSaved={(saved) =>
        load.mutate({
          permissions,
          roles: roles.map((r) =>
            r.key === saved.key ? { ...r, ...saved } : r,
          ),
        })
      }
    />
  );
}

/** Create or edit a role: details, data scope and a permission picker grouped by module. */
function RoleForm({
  existing,
  roles,
  catalog,
  onSaved,
}: {
  existing?: RoleWithCount;
  roles: RoleWithCount[];
  catalog: PermissionDefinition[];
  onSaved: (role: RoleDefinition) => void;
}) {
  const permissions = companyPermissions(catalog);
  const { def: me, features } = useAuth();
  const isNew = !existing;
  /** A built-in role is shared by every company, so it can only be read and copied here. */
  const readOnly = !!existing && !isOwnRole(existing);
  const [busy, setBusy] = React.useState(false);
  const locked = readOnly || busy;
  const lacking = existing ? notHeld(existing, me.permissions) : [];
  const [copying, setCopying] = React.useState(false);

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

  const userCount = existing?.userCount ?? 0;
  const canGrant = (p: Permission) => me.permissions.includes(p);
  const modules = [...new Set(permissions.map((p) => p.module))];

  const all = roleErrors(f, isNew ? roles.map((r) => r.key) : []);
  const errors = { key: isNew ? all.key : null, label: all.label };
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

  const save = async () => {
    setTried(true);
    if (!valid || locked) return;
    const label = f.label.trim();
    const fields = {
      label,
      shortLabel: f.shortLabel.trim() || label.slice(0, 60),
      description: f.description.trim(),
      scope: f.scope,
      permissions: f.permissions,
    };
    setBusy(true);
    try {
      if (isNew) {
        const made = await adminApi.createRole({ key: f.key, ...fields });
        navigateTo(`role-${made.key}`);
        return;
      }
      const saved = await adminApi.updateRole(existing.key, fields);
      setF({
        key: saved.key,
        label: saved.label,
        shortLabel: saved.shortLabel,
        description: saved.description,
        scope: saved.scope,
        permissions: [...saved.permissions],
      });
      onSaved(saved);
    } catch {
      // The API client has already toasted why. What was typed stays on the form.
    }
    setBusy(false);
  };
  const remove = async () => {
    if (!existing || busy) return;
    setBusy(true);
    try {
      await adminApi.deleteRole(existing.key);
      navigateTo("roles");
    } catch {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const view = readOnly
    ? viewOf(existing)
    : viewForScope(f.scope, f.permissions);

  /** The person would sign in to "You do not have access". Nothing ticked yet is not worth a warning. */
  const opensNothing =
    !readOnly &&
    f.permissions.length > 0 &&
    !homeOf(
      {
        ...me,
        key: f.key,
        isSuperAdmin: false,
        scope: f.scope,
        permissions: f.permissions,
        home: "dashboard",
      },
      features,
    );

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
            {readOnly && !lacking.length && (
              <Button onClick={() => setCopying(true)}>
                <Copy /> Make a copy
              </Button>
            )}
            {existing && !readOnly && (
              <Button
                variant="destructive-outline"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 /> Delete
              </Button>
            )}
            {!readOnly && (
              <Button onClick={() => void save()} disabled={!dirty || busy}>
                {busy ? "Saving…" : isNew ? "Create role" : "Save changes"}
              </Button>
            )}
          </div>
        }
      />
      <PageBody>
        {readOnly && (
          <Banner
            tone="info"
            icon={<ShieldCheck className="mt-0.5 size-4 text-primary" />}
            title="Built-in role, shared by all companies"
          >
            It can&apos;t be changed or deleted here.{" "}
            {lacking.length
              ? `You can't copy it either, because it holds permissions your own role doesn't: ${lacking
                  .map((k) => catalog.find((p) => p.key === k)?.label ?? k)
                  .join(", ")}.`
              : "Make a copy to have your own version."}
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
                maxLength={120}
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
                disabled={!isNew || busy}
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
                maxLength={60}
                placeholder="Billing"
                onChange={(e) => setF({ ...f, shortLabel: e.target.value })}
              />
            </Field>
            <Field label="Description" htmlFor="role-desc" optional>
              <Textarea
                id="role-desc"
                rows={2}
                maxLength={500}
                value={f.description}
                disabled={locked}
                onChange={(e) => setF({ ...f, description: e.target.value })}
              />
            </Field>
          </div>
          {existing && (
            <p className="mt-3 text-[12px] text-subtle">
              {userCount
                ? `${userCount} user(s) have this role.`
                : "No users have this role yet."}{" "}
              Portal: {VIEW_LABEL[view]}.
            </p>
          )}
        </Section>

        <Section title="Data scope">
          <div className="grid gap-2 md:grid-cols-2">
            {SCOPES.map((s) => {
              const off =
                locked || (!!existing && !scopeFits(s, existing.kind));
              return (
                <label
                  key={s}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-md border p-3",
                    f.scope === s
                      ? "border-primary bg-primary-soft/50"
                      : "border-hairline hover:bg-slate-50",
                    off && "cursor-default opacity-80",
                  )}
                >
                  <input
                    type="radio"
                    name="scope"
                    className="mt-0.5 accent-[#0b6a9a]"
                    checked={f.scope === s}
                    disabled={off}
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
              );
            })}
          </div>
          <p className="mt-2 text-[12px] text-subtle">
            Portal: {VIEW_LABEL[view]}.
            {existing && !readOnly
              ? " A saved role can't move between a practice's own records and the company's. Make a new role for that."
              : ""}
          </p>
        </Section>

        <Section
          title={`Permissions (${f.permissions.filter((k) => !HIDDEN_PERMISSIONS.has(k)).length} of ${permissions.length})`}
        >
          <div className="grid gap-3 lg:grid-cols-2">
            {modules.map((m) => {
              const perms = permissions.filter((p) => p.module === m);
              const grantable = perms.filter((p) => canGrant(p.key));
              const allOn =
                grantable.length > 0 &&
                grantable.every((p) => f.permissions.includes(p.key));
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
                              checked={f.permissions.includes(p.key)}
                              disabled={locked || !grantableP}
                              onChange={(e) => toggle(p.key, e.target.checked)}
                            />
                            <span className="min-w-0">
                              <span className="flex items-center gap-1.5 text-[12.5px] font-medium">
                                {p.label}
                                {!grantableP && !readOnly && (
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
          {opensNothing && (
            <div className="mt-3">
              <Banner
                tone="warning"
                title="These permissions don't open any screen"
              >
                Someone with this role could sign in but not see anything. Add a
                permission such as one that views orders.
              </Banner>
            </div>
          )}
          {!readOnly && (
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
            existing ? `${existing.label} will be removed.` : undefined
          }
          footer={
            <>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={busy || userCount > 0}
                onClick={() => void remove()}
              >
                Delete role
              </Button>
            </>
          }
        >
          <p className="text-[13px] text-subtle">
            {userCount
              ? `${userCount} user(s) still have this role. Move them to another role first.`
              : "This cannot be undone."}
          </p>
        </DialogContent>
      </Dialog>
      {copying && existing && (
        <CopyRoleDialog
          role={existing}
          takenKeys={roles.map((r) => r.key)}
          onClose={() => setCopying(false)}
          onCopied={(made) => navigateTo(`role-${made.key}`)}
        />
      )}
    </div>
  );
}
