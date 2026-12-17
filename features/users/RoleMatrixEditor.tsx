"use client";

import * as React from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import type { CrudKey, ModulePermission } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const CRUD: CrudKey[] = ["create", "read", "update", "delete"];

function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-4 w-7 shrink-0 rounded-full transition disabled:cursor-default", checked ? "bg-primary" : "bg-slate-300", disabled && "opacity-70")}
    >
      <span className={cn("absolute top-0.5 size-3 rounded-full bg-white shadow transition", checked ? "left-3.5" : "left-0.5")} />
    </button>
  );
}

export { Toggle };

/** Module x Create/Read/Update/Delete permission matrix with role tabs. */
export function RoleMatrixEditor({ roles }: { roles: { key: string; label: string }[] }) {
  const data = useData();
  const [role, setRole] = React.useState(roles[0].key);
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState<ModulePermission[]>(() => structuredClone(data.roleMatrix[roles[0].key] ?? []));

  const pick = (key: string) => {
    setRole(key);
    setEditing(false);
    setDraft(structuredClone(data.roleMatrix[key] ?? []));
  };
  const rows = editing ? draft : (data.roleMatrix[role] ?? []);

  const patch = (path: number[], fn: (m: ModulePermission) => void) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      let m = next[path[0]];
      if (path.length > 1) m = m.children![path[1]];
      fn(m);
      return next;
    });
  };

  const renderRow = (m: ModulePermission, path: number[], parentEnabled = true) => {
    const enabled = m.enabled && parentEnabled;
    return (
      <React.Fragment key={path.join("-")}>
        <TR>
          <TD className={cn(path.length > 1 && "pl-10")}>
            <div className="flex items-center gap-2.5">
              <Toggle checked={m.enabled} disabled={!editing || !parentEnabled} onChange={(v) => patch(path, (x) => (x.enabled = v))} label={`${m.module} access`} />
              <span className={cn("font-medium", !enabled && "text-subtle")}>{m.module}</span>
            </div>
          </TD>
          {CRUD.map((c) =>
            m.children ? (
              <TD key={c} />
            ) : (
              <TD key={c} className="text-center">
                <input
                  type="checkbox"
                  aria-label={`${m.module} ${c}`}
                  checked={m.crud[c] && enabled}
                  disabled={!editing || !enabled}
                  onChange={(e) => patch(path, (x) => (x.crud[c] = e.target.checked))}
                  className="size-3.5 accent-[#d92d20] disabled:opacity-60"
                />
              </TD>
            ),
          )}
        </TR>
        {m.children?.map((ch, i) => renderRow(ch, [path[0], i], enabled))}
      </React.Fragment>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="inline-flex rounded-md border border-hairline bg-surface p-0.5">
          {roles.map((r) => (
            <button
              key={r.key}
              type="button"
              role="tab"
              aria-selected={role === r.key}
              onClick={() => pick(r.key)}
              className={cn("rounded px-4 py-1.5 text-[13px] font-medium transition", role === r.key ? "bg-primary-soft text-primary" : "text-subtle hover:text-ink")}
            >
              {r.label}
            </button>
          ))}
        </div>
        {editing ? (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setEditing(false);
                setDraft(structuredClone(data.roleMatrix[role] ?? []));
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                data.setRoleMatrix(role, draft);
                setEditing(false);
                toast.success("Role permissions saved", { description: `${roles.find((r) => r.key === role)?.label} access updated.` });
              }}
            >
              Save changes
            </Button>
          </div>
        ) : (
          <Button
            variant="outline-primary"
            onClick={() => {
              setDraft(structuredClone(data.roleMatrix[role] ?? []));
              setEditing(true);
            }}
          >
            <Pencil className="!size-3" /> Edit
          </Button>
        )}
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH className="w-1/2">Module</TH>
              {CRUD.map((c) => (
                <TH key={c} className="text-center capitalize">
                  {c}
                </TH>
              ))}
            </TR>
          </THead>
          <TBody>{rows.map((m, i) => renderRow(m, [i]))}</TBody>
        </Table>
      </section>
    </div>
  );
}
