"use client";
import { navigateTo, RouteLink } from "@/context/Router";

import * as React from "react";
import { ChevronRight, Plus, Users } from "lucide-react";
import type { AuditEvent } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { FilterSelect, SearchInput } from "@/components/shared/Form";
import { Pagination, usePaged } from "@/components/shared/Pagination";
import { Pill } from "@/components/shared/StatusPill";
import { EmptyState } from "@/components/shared/EmptyState";
import { LogoMark } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { LineTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { UserDialog } from "./UserDialog";
import { diagoneLocations } from "@/mockData";
import { DEMO_TODAY, fmtStamp, timeAgo } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Tab = "users" | "activity";

export function UsersPage() {
  const [tab, setTab] = React.useState<Tab>("users");
  return (
    <div>
      <PageHeader
        title="Users"
        tabs={
          <LineTabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "users", label: "All users" },
              { value: "activity", label: "Activity log" },
            ]}
          />
        }
      />
      <PageBody>
        {tab === "users" && <AllUsers />}
        {tab === "activity" && <ActivityLog />}
      </PageBody>
    </div>
  );
}

function AllUsers() {
  const data = useData();
  const [q, setQ] = React.useState("");
  const [role, setRole] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [open, setOpen] = React.useState(false);
  const rows = data.users.filter(
    (u) =>
      (!q ||
        `${u.firstName} ${u.lastName} ${u.email}`
          .toLowerCase()
          .includes(q.toLowerCase())) &&
      (role === "all" || u.roleKey === role) &&
      (status === "all" || u.status === status),
  );
  const paged = usePaged(rows, 10);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search users"
          className="w-60"
        />
        <FilterSelect
          label="Role"
          value={role}
          onChange={setRole}
          options={[
            { value: "all", label: "All" },
            ...data.roles.map((r) => ({ value: r.key, label: r.label })),
          ]}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "All" },
            { value: "active", label: "Active" },
            { value: "inactive", label: "Inactive" },
          ]}
        />
        <Button className="ml-auto" onClick={() => setOpen(true)}>
          <Plus /> Add new
        </Button>
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        {rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users found"
            body="Change the filters, or add a new user."
            action={
              <Button onClick={() => setOpen(true)}>
                <Plus /> Add new
              </Button>
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Role</TH>
                  <TH>Email</TH>
                  <TH>Location</TH>
                  <TH>Status</TH>
                  <TH className="w-8" />
                </TR>
              </THead>
              <TBody>
                {paged.slice.map((u) => (
                  <TR
                    key={u.id}
                    className="cursor-pointer hover:bg-slate-50"
                    onClick={() => navigateTo(`user-${u.id}`)}
                  >
                    <TD className="font-medium">
                      {u.firstName} {u.lastName}
                    </TD>
                    <TD>
                      {data.roles.find((r) => r.key === u.roleKey)?.label ??
                        "No role"}
                    </TD>
                    <TD>{u.email}</TD>
                    <TD>
                      {diagoneLocations.find(
                        (l) => l.id === u.primaryLocationId,
                      )?.name ?? "—"}
                    </TD>
                    <TD>
                      <Pill tone={u.status === "active" ? "blue" : "neutral"}>
                        {u.status === "active" ? "Active" : "Inactive"}
                      </Pill>
                    </TD>
                    <TD>
                      <ChevronRight className="size-4 text-subtle" />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination {...paged} />
          </>
        )}
      </section>
      <UserDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

/* ------------------------------------------------------------------------ */

const DAY_FILTERS = [
  { value: "all", label: "All dates" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

function dayLabel(date: string) {
  if (date === DEMO_TODAY) return "Today";
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ActivityLog({ entityId }: { entityId?: string }) {
  const data = useData();
  const [q, setQ] = React.useState("");
  const [day, setDay] = React.useState("all");
  const [actor, setActor] = React.useState("all");
  const [applied, setApplied] = React.useState({
    q: "",
    day: "all",
    actor: "all",
  });
  const actors = Array.from(new Set(data.audit.map((e) => e.actorName))).sort();
  const minDate =
    { all: "0000", today: DEMO_TODAY, "7d": "2026-12-08", "30d": "2026-11-15" }[
      applied.day
    ] ?? "0000";
  const events = data.audit.filter(
    (e) =>
      (!entityId || e.entityId === entityId) &&
      e.at.slice(0, 10) >= minDate &&
      (applied.actor === "all" || e.actorName === applied.actor) &&
      (!applied.q ||
        `${e.action} ${e.detail} ${e.entityId ?? ""} ${e.actorName}`
          .toLowerCase()
          .includes(applied.q.toLowerCase())),
  );
  const groups = events.reduce<Record<string, AuditEvent[]>>((acc, e) => {
    (acc[e.at.slice(0, 10)] ??= []).push(e);
    return acc;
  }, {});
  const days = Object.keys(groups).sort().reverse();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search activity"
          className="w-60"
        />
        <FilterSelect
          label="Date"
          value={day}
          onChange={setDay}
          options={DAY_FILTERS}
        />
        <FilterSelect
          label="Users"
          value={actor}
          onChange={setActor}
          options={[
            { value: "all", label: "All" },
            ...actors.map((a) => ({ value: a, label: a })),
          ]}
        />
        <Button onClick={() => setApplied({ q, day, actor })}>Apply</Button>
      </div>
      {days.length === 0 && (
        <p className="py-10 text-center text-[12.5px] text-subtle">
          No activity for these filters.
        </p>
      )}
      {days.map((d) => (
        <section key={d} className="space-y-2">
          <h3 className="text-[13px] font-semibold">{dayLabel(d)}</h3>
          <ul className="space-y-2">
            {groups[d].map((e) => {
              const system = e.actorRole === "System";
              return (
                <li
                  key={e.id}
                  className="flex items-start gap-3 rounded-md border border-hairline bg-surface px-3 py-2.5 text-[12.5px]"
                >
                  <span
                    className={cn(
                      "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold",
                      system ? "bg-navy" : "bg-[#e0e7ff] text-[#4f46e5]",
                    )}
                  >
                    {system ? (
                      <LogoMark className="size-4" />
                    ) : (
                      e.actorName.replace("Dr. ", "")[0]
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-medium text-primary">
                        {e.actorName}
                      </span>{" "}
                      <span>{e.action.toLowerCase()}</span>
                      {e.entityId &&
                        (e.entityId.startsWith("DG-") ? (
                          <RouteLink
                            to={`order-${e.entityId}`}
                            className="ml-1 text-primary hover:underline"
                          >
                            #{e.entityId}
                          </RouteLink>
                        ) : (
                          <span className="ml-1">#{e.entityId}</span>
                        ))}
                    </p>
                    <p className="mt-0.5 text-subtle">{e.detail}</p>
                  </div>
                  <span className="shrink-0 text-right text-[11.5px] text-subtle">
                    {d === DEMO_TODAY ? timeAgo(e.at) : fmtStamp(e.at)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
