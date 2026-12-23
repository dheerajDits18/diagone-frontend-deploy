"use client";

import * as React from "react";
import { KeyRound, Pencil } from "lucide-react";
import { toast } from "sonner";
import type { AppUser } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Section } from "@/components/shared/Section";
import { InfoRows } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { UserDialog } from "./UserDialog";
import { diagoneLocations } from "@/mockData";
import { fmtStamp } from "@/lib/dates";

export function UserDetail({ user }: { user: AppUser }) {
  const data = useData();
  const [open, setOpen] = React.useState(false);
  const name = `${user.firstName} ${user.lastName}`;
  const activity = data.audit
    .filter((e) => e.actorName === name || e.actorName === `Dr. ${name}`)
    .slice(0, 8);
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
          <Pill tone={user.status === "active" ? "blue" : "neutral"}>
            {user.status === "active" ? "Active" : "Inactive"}
          </Pill>
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                data.upsertUser({
                  ...user,
                  status: user.status === "active" ? "inactive" : "active",
                });
                toast.success(
                  user.status === "active"
                    ? "User deactivated"
                    : "User reactivated",
                  { description: name },
                );
              }}
            >
              {user.status === "active" ? "Deactivate" : "Reactivate"}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                toast.success("Token resent", {
                  description: `A new sign-up link was emailed to ${user.email}.`,
                })
              }
            >
              <KeyRound className="!size-3.5" /> Resend Token
            </Button>
            <Button onClick={() => setOpen(true)}>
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
                    {user.officePhone}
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
                  [
                    "Portal access",
                    data.roles.find((r) => r.key === user.roleKey)?.label ??
                      "No role",
                  ],
                  ["Title", user.title],
                ]}
              />
            </Section>
            <Section title="Territory" onEdit={() => setOpen(true)}>
              <InfoRows
                rows={[
                  [
                    "Location",
                    <ul key="l" className="space-y-1">
                      {user.locationIds.map((id) => {
                        const l = diagoneLocations.find((x) => x.id === id)!;
                        return (
                          <li key={id} className="flex items-center gap-2">
                            {l.name}, {l.address.city}, {l.address.state}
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
          </div>
        </div>
        <Section title="Recent activity">
          {activity.length === 0 ? (
            <p className="text-[12.5px] text-subtle">
              No activity recorded for this user in the demo period.
            </p>
          ) : (
            <ul className="divide-y divide-hairline text-[12.5px]">
              {activity.map((e) => (
                <li key={e.id} className="flex gap-3 py-2">
                  <span className="flex-1">
                    {e.action}
                    {e.entityId && (
                      <span className="text-subtle"> · {e.entityId}</span>
                    )}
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
      </PageBody>
      <UserDialog user={user} open={open} onOpenChange={setOpen} />
    </div>
  );
}
