"use client";

import * as React from "react";
import { licenceLine } from "@/lib/report";
import { KeyRound, Pencil } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Section } from "@/components/shared/Section";
import { InfoRows } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { NotFound } from "@/components/layout/AccessDenied";
import { Button } from "@/components/ui/button";
import { UserDialog } from "./UserDialog";
import { activityText } from "@/lib/activity-text";
import { useAudit, useUser, usersApi, type ApiUser } from "@/lib/users-api";
import { can } from "@/lib/rbac";
import { fmtStamp } from "@/lib/dates";

/**
 * Loads one user from the API. The API answers 404 for a user who does not exist and for one in another
 * company, so both show the same "not found" page.
 */
export function LiveUserDetail({ id }: { id: string }) {
  const load = useUser(id);
  if (load.status === "notfound") return <NotFound />;
  if (load.status === "error")
    return (
      <ErrorState
        message={load.error ?? "The user could not be loaded."}
        onRetry={load.reload}
      />
    );
  if (load.status !== "ready" || !load.user) return <LoadingState />;
  return <UserDetail user={load.user} onChanged={load.setUser} />;
}

function UserDetail({
  user,
  onChanged,
}: {
  user: ApiUser;
  onChanged: (user: ApiUser) => void;
}) {
  const { def } = useAuth();
  const catalog = useCatalog();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<"status" | "invite" | null>(null);
  const name = `${user.firstName} ${user.lastName}`;
  const activity = useAudit(
    can(def, "audit:view")
      ? { actorUserId: user.id, limit: 8, offset: 0 }
      : null,
  );
  const events = (activity.page?.items ?? []).map(activityText);
  const active = user.status === "active";
  const practice = user.practiceId
    ? catalog.practice(user.practiceId)
    : undefined;
  const provider = user.referringProviderId
    ? catalog.provider(user.referringProviderId)
    : undefined;
  const technician = user.technicianId
    ? catalog.technician(user.technicianId)
    : undefined;

  // The client shows the API's reply message, so nothing here claims more than the API did.
  const toggleStatus = async () => {
    setBusy("status");
    try {
      onChanged(
        await usersApi.update(user.id, {
          status: active ? "inactive" : "active",
        }),
      );
    } catch {
      // Shown by the client.
    } finally {
      setBusy(null);
    }
  };
  const resend = async () => {
    setBusy("invite");
    try {
      await usersApi.resendInvitation(user.id);
    } catch {
      // Shown by the client.
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={name}
        crumbs={[
          { label: "Users", to: "users" },
          { label: "All Users", to: "users" },
          { label: name },
        ]}
        meta={
          <Pill tone={active ? "blue" : "neutral"}>
            {active ? "Active" : "Inactive"}
          </Pill>
        }
        actions={
          <>
            <Button variant="outline" disabled={!!busy} onClick={toggleStatus}>
              {busy === "status"
                ? "Saving…"
                : active
                  ? "Deactivate"
                  : "Reactivate"}
            </Button>
            {active && (
              <Button
                variant="outline"
                disabled={!!busy}
                onClick={resend}
                title="Creates a new set-password link. Earlier unused links stop working."
              >
                <KeyRound className="!size-3.5" />{" "}
                {busy === "invite" ? "Sending…" : "Send set-password link"}
              </Button>
            )}
            <Button disabled={!!busy} onClick={() => setOpen(true)}>
              <Pencil className="!size-3.5" /> Edit
            </Button>
          </>
        }
      />
      <PageBody>
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="User Info" onEdit={() => setOpen(true)}>
            <InfoRows
              rows={[
                ["First name", user.firstName],
                ["Last name", user.lastName],
                ["Email", user.email],
                [
                  "Phone",
                  <span key="p" className="num">
                    {user.phone || "—"}
                  </span>,
                ],
                [
                  "Office phone",
                  <span key="o" className="num">
                    {user.officePhone || "—"}
                    {user.officeExt ? ` ext. ${user.officeExt}` : ""}
                  </span>,
                ],
              ]}
            />
          </Section>
          <div className="space-y-4">
            <Section title="User Type" onEdit={() => setOpen(true)}>
              <InfoRows
                rows={[
                  ["Portal access", user.roleLabel || "No role"],
                  ["Title", user.title || "—"],
                  ...(practice
                    ? ([["Practice", practice.name]] as [
                        string,
                        React.ReactNode,
                      ][])
                    : []),
                  ...(provider
                    ? ([["Referring provider", provider.name]] as [
                        string,
                        React.ReactNode,
                      ][])
                    : []),
                  ...(technician
                    ? ([["Technician profile", technician.name]] as [
                        string,
                        React.ReactNode,
                      ][])
                    : []),
                  // L3: the licence a lab specialist signs with.
                  ...(user.licence
                    ? ([["Licence", licenceLine(user.licence)]] as [
                        string,
                        React.ReactNode,
                      ][])
                    : []),
                ]}
              />
            </Section>
            {user.locationIds.length > 0 && (
              <Section title="Territory" onEdit={() => setOpen(true)}>
                <InfoRows
                  rows={[
                    [
                      "Location",
                      <ul key="l" className="space-y-1">
                        {user.locationIds.map((id) => {
                          const l = catalog.location(id);
                          return (
                            <li key={id} className="flex items-center gap-2">
                              {l
                                ? `${l.name}, ${l.address.city}, ${l.address.state}`
                                : "Unknown location"}
                              {id === user.primaryLocationId && (
                                <Pill tone="emerald" dot={false}>
                                  Primary
                                </Pill>
                              )}
                            </li>
                          );
                        })}
                      </ul>,
                    ],
                  ]}
                />
              </Section>
            )}
          </div>
        </div>
        {activity.status !== "idle" && (
          <Section title="Recent activity">
            {activity.status === "error" ? (
              <p className="text-[12.5px] text-subtle">
                {activity.error}{" "}
                <button
                  type="button"
                  className="text-primary hover:underline"
                  onClick={activity.reload}
                >
                  Try again
                </button>
              </p>
            ) : activity.status === "loading" ? (
              <p className="text-[12.5px] text-subtle">Loading activity…</p>
            ) : events.length === 0 ? (
              <p className="text-[12.5px] text-subtle">
                No activity recorded for this user yet.
              </p>
            ) : (
              <ul className="divide-y divide-hairline text-[12.5px]">
                {events.map((e) => (
                  <li key={e.id} className="flex gap-3 py-2">
                    <span className="flex-1">
                      {e.action}
                      <span className="block text-subtle">{e.detail}</span>
                    </span>
                    <span className="shrink-0 text-[11.5px] text-subtle">
                      {fmtStamp(e.at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}
      </PageBody>
      <UserDialog
        user={user}
        open={open}
        onOpenChange={setOpen}
        onSaved={(u) => {
          onChanged(u);
          setOpen(false);
        }}
      />
    </div>
  );
}
