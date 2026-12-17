"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import type { GroupPermission, PermissionType, UserGroup } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LineTabs } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { diagoneLocations } from "@/mockData";
import { cn } from "@/lib/utils";

const CATEGORY_OPTIONS = (practices: string[]): Record<GroupPermission["category"], string[]> => ({
  Region: ["Central Texas", "Gulf Coast", "North Texas", "South Texas", "Oklahoma"],
  State: ["Texas", "Oklahoma", "Louisiana", "New Mexico", "Arkansas"],
  Practice: practices,
  Location: diagoneLocations.map((l) => l.name),
});

const TYPE_STYLE: Record<PermissionType, string> = {
  include: "bg-emerald-50 text-emerald-700",
  exclude: "bg-rose-50 text-rose-700",
  all: "bg-sky-50 text-sky-700",
};

export function GroupDetail({ group }: { group: UserGroup }) {
  const [tab, setTab] = React.useState<"config" | "users">("config");
  return (
    <div>
      <PageHeader
        title={group.name}
        crumbs={[{ label: "Users", to: "users" }, { label: "Groups", to: "users" }, { label: group.name }]}
        tabs={
          <LineTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "config", label: "Configuration" },
              { value: "users", label: "Users & Locations" },
            ]}
          />
        }
      />
      <PageBody>{tab === "config" ? <Configuration group={group} /> : <UsersAndLocations group={group} />}</PageBody>
    </div>
  );
}

function OptionPicker({ options, value, onChange, disabled }: { options: string[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const [q, setQ] = React.useState("");
  const shown = options.filter((o) => o.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[12px]">
          {v}
          {!disabled && (
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))}>
              <X className="size-3" />
            </button>
          )}
        </span>
      ))}
      {disabled ? (
        <span className="text-[12px] text-subtle">Every option</span>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="rounded border border-dashed border-[#d0d5dd] px-2 py-0.5 text-[12px] text-subtle hover:border-primary hover:text-primary">
              + Add
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64 p-2">
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="pl-7" onKeyDown={(e) => e.stopPropagation()} />
            </div>
            <div className="max-h-56 overflow-y-auto">
              {shown.map((o) => (
                <label key={o} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[12.5px] hover:bg-slate-50">
                  <input type="checkbox" checked={value.includes(o)} onChange={(e) => onChange(e.target.checked ? [...value, o] : value.filter((x) => x !== o))} className="size-3.5 accent-[#0b6a9a]" />
                  {o}
                </label>
              ))}
              {shown.length === 0 && <p className="px-2 py-2 text-[12px] text-subtle">No matches</p>}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

function Configuration({ group }: { group: UserGroup }) {
  const data = useData();
  const [name, setName] = React.useState(group.name);
  const [perms, setPerms] = React.useState<GroupPermission[]>(group.permissions);
  const options = CATEGORY_OPTIONS(data.practices.map((p) => p.name));
  const dirty = name !== group.name || JSON.stringify(perms) !== JSON.stringify(group.permissions);
  const invalid = perms.some((p) => p.type !== "all" && p.options.length === 0);
  return (
    <div className="space-y-4">
      <section className="rounded-md border border-hairline bg-surface p-5">
        <Field label="Group name" className="max-w-md" error={!name.trim() ? "Group name is required." : null}>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </section>
      <section className="rounded-md border border-hairline bg-surface">
        <div className="px-5 py-4">
          <h2 className="text-[15px] font-semibold">Data permission</h2>
          <p className="text-[12px] text-subtle">Members only see orders, schedules and practices that match every row.</p>
        </div>
        <Table>
          <THead>
            <TR>
              <TH className="w-40">Categories</TH>
              <TH className="w-44">Permission types</TH>
              <TH>Options</TH>
            </TR>
          </THead>
          <TBody>
            {perms.map((p, i) => (
              <TR key={p.category}>
                <TD className="font-medium">{p.category}</TD>
                <TD>
                  <Select value={p.type} onValueChange={(v) => setPerms(perms.map((x, j) => (j === i ? { ...x, type: v as PermissionType, options: v === "all" ? [] : x.options } : x)))}>
                    <SelectTrigger className={cn("h-7 w-32 rounded-full border-0 text-[12px] font-medium", TYPE_STYLE[p.type])} aria-label={`${p.category} permission type`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="include">Include</SelectItem>
                      <SelectItem value="exclude">Exclude</SelectItem>
                      <SelectItem value="all">All</SelectItem>
                    </SelectContent>
                  </Select>
                </TD>
                <TD>
                  <OptionPicker options={options[p.category]} value={p.options} disabled={p.type === "all"} onChange={(v) => setPerms(perms.map((x, j) => (j === i ? { ...x, options: v } : x)))} />
                  {p.type !== "all" && p.options.length === 0 && <p className="mt-1 text-[11.5px] text-rose-600">Pick at least one option or choose All.</p>}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </section>
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          disabled={!dirty}
          onClick={() => {
            setName(group.name);
            setPerms(group.permissions);
          }}
        >
          Cancel
        </Button>
        <Button
          disabled={!dirty || invalid || !name.trim()}
          onClick={() => {
            data.upsertGroup({ ...group, name: name.trim(), permissions: perms });
            toast.success("Group saved", { description: name.trim() });
          }}
        >
          Save changes
        </Button>
      </div>
    </div>
  );
}

function UsersAndLocations({ group }: { group: UserGroup }) {
  const data = useData();
  const members = data.users.filter((u) => u.groupIds.includes(group.id));
  const [matrix, setMatrix] = React.useState<Record<string, string[]>>(() => Object.fromEntries(members.map((u) => [u.id, u.locationIds])));
  const toggle = (uid: string, loc: string, v: boolean) => setMatrix((m) => ({ ...m, [uid]: v ? [...(m[uid] ?? []), loc] : (m[uid] ?? []).filter((x) => x !== loc) }));
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {diagoneLocations.map((l) => (
          <div key={l.id} className="rounded-md border border-hairline bg-surface px-3 py-2">
            <p className="truncate text-[12px] text-subtle">{l.name}</p>
            <p className="num text-lg font-semibold">{Object.values(matrix).filter((ids) => ids.includes(l.id)).length}</p>
          </div>
        ))}
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>Name</TH>
              <TH>Role</TH>
              <TH>Title</TH>
              <TH className="text-center">All location</TH>
              {diagoneLocations.map((l) => (
                <TH key={l.id} className="text-center">
                  {l.name.replace("Diagone ", "")}
                </TH>
              ))}
            </TR>
          </THead>
          <TBody>
            {members.map((u) => {
              const ids = matrix[u.id] ?? [];
              const all = ids.length === diagoneLocations.length;
              return (
                <TR key={u.id}>
                  <TD className="font-medium">
                    {u.firstName} {u.lastName}
                  </TD>
                  <TD>{u.role}</TD>
                  <TD>{u.title}</TD>
                  <TD className="text-center">
                    <input type="checkbox" aria-label={`All locations for ${u.firstName}`} checked={all} onChange={(e) => setMatrix((m) => ({ ...m, [u.id]: e.target.checked ? diagoneLocations.map((l) => l.id) : [] }))} className="size-3.5 accent-[#d92d20]" />
                  </TD>
                  {diagoneLocations.map((l) => (
                    <TD key={l.id} className="text-center">
                      <input type="checkbox" aria-label={`${u.firstName} at ${l.name}`} checked={ids.includes(l.id)} onChange={(e) => toggle(u.id, l.id, e.target.checked)} className="size-3.5 accent-[#d92d20]" />
                    </TD>
                  ))}
                </TR>
              );
            })}
            {members.length === 0 && (
              <TR>
                <TD colSpan={4 + diagoneLocations.length} className="py-10 text-center text-subtle">
                  No users in this group yet. Add the group to a user from their profile.
                </TD>
              </TR>
            )}
          </TBody>
        </Table>
      </section>
      <div className="flex justify-end">
        <Button
          onClick={() => {
            const empty = members.find((u) => (matrix[u.id] ?? []).length === 0);
            if (empty) return toast.error(`${empty.firstName} ${empty.lastName} needs at least one location`);
            members.forEach((u) => {
              const ids = matrix[u.id];
              if (JSON.stringify(ids) !== JSON.stringify(u.locationIds)) data.upsertUser({ ...u, locationIds: ids, primaryLocationId: ids.includes(u.primaryLocationId ?? "") ? u.primaryLocationId : ids[0] });
            });
            toast.success("Locations saved", { description: `${members.length} user(s) updated.` });
          }}
        >
          Save
        </Button>
      </div>
    </div>
  );
}
