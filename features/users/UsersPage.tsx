"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import { ChevronRight, Plus, Users } from "lucide-react";
import type { AuditEvent } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { FilterSelect, SearchInput } from "@/components/shared/Form";
import { Pagination } from "@/components/shared/Pagination";
import { Pill } from "@/components/shared/StatusPill";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { LogoMark } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { LineTabs } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { UserDialog } from "./UserDialog";
import { activityText } from "@/lib/activity-text";
import {
  useAudit,
  useCompanyRoles,
  useDebounced,
  useUsers,
} from "@/lib/users-api";
import { can } from "@/lib/rbac";
import { fmtStampZone, todayISO } from "@/lib/dates";

type Tab = "users" | "activity";

const PAGE_SIZE = 10;

export function UsersPage() {
  const { def } = useAuth();
  const canAudit = can(def, "audit:view");
  const [tab, setTab] = React.useState<Tab>("users");
  return (
    <div>
      <PageHeader
        title="Users"
        tabs={
          canAudit ? (
            <LineTabs<Tab>
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "users", label: "All users" },
                { value: "activity", label: "Activity log" },
              ]}
            />
          ) : undefined
        }
      />
      <PageBody>
        {tab === "users" && <AllUsers />}
        {tab === "activity" && canAudit && <ActivityLog />}
      </PageBody>
    </div>
  );
}

function AllUsers() {
  const catalog = useCatalog();
  const roles = useCompanyRoles();
  const [q, setQ] = React.useState("");
  const [role, setRole] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [open, setOpen] = React.useState(false);
  const search = useDebounced(q.trim());
  const users = useUsers({
    q: search || undefined,
    roleKey: role === "all" ? undefined : role,
    status: status === "all" ? undefined : (status as "active" | "inactive"),
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const rows = users.page?.items ?? [];
  const total = users.page?.total ?? 0;
  const filtered = !!search || role !== "all" || status !== "all";
  // A new filter starts again at page 1.
  const filter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={q}
          onChange={filter(setQ)}
          placeholder="Search users"
          className="w-60"
        />
        <FilterSelect
          label="Role"
          value={role}
          onChange={filter(setRole)}
          options={[
            { value: "all", label: "All" },
            ...roles.roles.map((r) => ({ value: r.key, label: r.label })),
          ]}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={filter(setStatus)}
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
      <section className="rounded-card border border-line-soft bg-surface shadow-card">
        {users.status === "error" ? (
          <ErrorState
            message={users.error ?? "The users could not be loaded."}
            onRetry={users.reload}
          />
        ) : users.status !== "ready" && !users.page ? (
          <LoadingState />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users found"
            body={
              filtered
                ? "Change the filters, or add a new user."
                : "This company has no users yet. Add the first one."
            }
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
                {rows.map((u) => (
                  <TR
                    key={u.id}
                    className="cursor-pointer hover:bg-surface-2"
                    onClick={() => navigateTo(`user-${u.id}`)}
                  >
                    <TD className="font-medium">
                      {u.firstName} {u.lastName}
                    </TD>
                    <TD>{u.roleLabel || "No role"}</TD>
                    <TD>{u.email}</TD>
                    <TD>
                      {(u.primaryLocationId &&
                        catalog.location(u.primaryLocationId)?.name) ||
                        (u.practiceId &&
                          catalog.practice(u.practiceId)?.name) ||
                        "—"}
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
            <Pagination
              page={page}
              pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
              setPage={setPage}
              total={total}
              pageSize={PAGE_SIZE}
            />
          </>
        )}
      </section>
      <UserDialog
        open={open}
        onOpenChange={setOpen}
        onSaved={(u) => {
          setOpen(false);
          navigateTo(`user-${u.id}`);
        }}
      />
    </>
  );
}

/* ------------------------------------------------------------------------ */

function dayLabel(date: string) {
  if (date === todayISO()) return "Today";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The company's activity log from the API, newest first. Search runs on the server. */
export function ActivityLog() {
  const [q, setQ] = React.useState("");
  const [page, setPage] = React.useState(1);
  const search = useDebounced(q.trim());
  const audit = useAudit({
    q: search || undefined,
    limit: 50,
    offset: (page - 1) * 50,
  });
  const events = audit.page?.items ?? [];
  const total = audit.page?.total ?? 0;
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
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          placeholder="Search activity"
          className="w-60"
        />
      </div>
      {audit.status === "error" ? (
        <ErrorState
          message={audit.error ?? "The activity log could not be loaded."}
          onRetry={audit.reload}
        />
      ) : audit.status !== "ready" && !audit.page ? (
        <LoadingState />
      ) : days.length === 0 ? (
        <p className="py-10 text-center text-[12.5px] text-subtle">
          {search
            ? "No activity matches this search."
            : "No activity recorded yet."}
        </p>
      ) : (
        <>
          {days.map((d) => (
            <section key={d} className="space-y-2">
              <h3 className="text-[13px] font-semibold">{dayLabel(d)}</h3>
              <ul className="space-y-2">
                {groups[d].map((e) => (
                  <ActivityItem key={e.id} event={e} today={d === todayISO()} />
                ))}
              </ul>
            </section>
          ))}
          <div className="rounded-card border border-line-soft bg-surface shadow-card">
            <Pagination
              page={page}
              pages={Math.max(1, Math.ceil(total / 50))}
              setPage={setPage}
              total={total}
              pageSize={50}
            />
          </div>
        </>
      )}
    </>
  );
}

function ActivityItem({
  event: e,
  today,
}: {
  event: AuditEvent;
  today: boolean;
}) {
  const system = e.actorRole === "System" || !e.actorName;
  const text = activityText(e);
  return (
    <li className="flex items-start gap-3 rounded-md border border-hairline bg-surface px-3 py-2.5 text-[12.5px]">
      {system ? (
        <LogoMark className="mt-0.5 size-6" />
      ) : (
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-[10px] font-semibold text-primary-text">
          {e.actorName.replace("Dr. ", "")[0]}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p>
          <span className="font-medium text-primary">
            {text.actorName || "System"}
          </span>{" "}
          <span>
            {text.action.charAt(0).toLowerCase() + text.action.slice(1)}
          </span>
        </p>
        <p className="mt-0.5 text-subtle">{text.detail}</p>
      </div>
      <span className="shrink-0 text-right text-[11.5px] text-subtle">
        {today
          ? new Date(e.at).toLocaleTimeString("en-US", {
              hour: "numeric",
              minute: "2-digit",
              timeZoneName: "short",
            })
          : fmtStampZone(e.at)}
      </span>
    </li>
  );
}
