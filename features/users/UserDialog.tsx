"use client";

import * as React from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import type { AppUser } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { useAuth } from "@/context/AuthContext";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckRow, Field } from "@/components/shared/Form";
import { formatPhone, STATE_NAMES } from "@/features/practices/forms";
import { diagoneLocations } from "@/mockData";
import { uid } from "@/lib/utils";

export const USER_ROLES: AppUser["role"][] = ["Admin", "Operator", "Technician", "Doctor", "Leader"];
/** Portal role a user gets when none was picked, from their job role. */
export const DEFAULT_PORTAL_ROLE: Record<AppUser["role"], string> = { Admin: "operations", Operator: "operations", Leader: "technician", Technician: "technician", Doctor: "doctor" };

export const USER_TITLES = ["Operations lead", "Scheduling coordinator", "Insurance specialist", "Practice user", "Lead technician", "Otolaryngologist", "Neurotologist"];

/** Add New User / Edit user (Diagone staff): info, type, territory and groups. */
export function UserDialog(props: { user?: AppUser; open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <UserForm key={props.user?.id ?? "new"} {...props} />}
    </Dialog>
  );
}

function UserForm({ user, onOpenChange }: { user?: AppUser; open: boolean; onOpenChange: (v: boolean) => void }) {
  const data = useData();
  const { isSuperAdmin } = useAuth();
  const blank = (): AppUser => ({
    id: uid("us"),
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    officePhone: "(512) 555-0140",
    officeExt: "",
    role: "Operator",
    title: "Scheduling coordinator",
    groupIds: [],
    state: "TX",
    city: "Austin",
    locationIds: ["dl_austin_s"],
    primaryLocationId: "dl_austin_s",
    status: "active",
  });
  const [f, setF] = React.useState<AppUser>(user ?? blank());
  const [tried, setTried] = React.useState(false);


  const errors = {
    firstName: !f.firstName.trim() ? "First name is required." : null,
    lastName: !f.lastName.trim() ? "Last name is required." : null,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email) ? "Enter a valid email." : data.users.some((u) => u.email === f.email && u.id !== f.id) ? "This email already belongs to a user." : null,
    officePhone: f.officePhone.replace(/\D/g, "").length !== 10 ? "Enter a 10-digit office phone." : null,
    locationIds: f.locationIds.length === 0 ? "Pick at least one location." : null,
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  const primary = diagoneLocations.find((l) => l.id === f.primaryLocationId) ?? diagoneLocations.find((l) => l.id === f.locationIds[0]);

  const save = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const loc = primary ?? diagoneLocations[0];
    data.upsertUser({ ...f, city: loc.address.city, state: loc.address.state });
    toast.success(user ? "User updated" : "User added", { description: user ? `${f.firstName} ${f.lastName}` : `A sign-up link was sent to ${f.email}.` });
    onOpenChange(false);
  };

  return (
      <DialogContent
        title={user ? "Edit user" : "Add New User"}
        className="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{user ? "Save" : "Add"}</Button>
          </>
        }
      >
        <div className="space-y-5">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-[13px] font-semibold">User Info</legend>
            <Field label="First name" error={E("firstName")}>
              <Input value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} invalid={!!E("firstName")} />
            </Field>
            <Field label="Last name" error={E("lastName")}>
              <Input value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} invalid={!!E("lastName")} />
            </Field>
            <Field label="Email" error={E("email")}>
              <Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} invalid={!!E("email")} />
            </Field>
            <Field label="Phone" optional>
              <Input value={f.phone} onChange={(e) => setF({ ...f, phone: formatPhone(e.target.value) })} />
            </Field>
            <Field label="Office phone" error={E("officePhone")}>
              <Input value={f.officePhone} onChange={(e) => setF({ ...f, officePhone: formatPhone(e.target.value) })} invalid={!!E("officePhone")} />
            </Field>
            <Field label="Office ext" optional>
              <Input value={f.officeExt} onChange={(e) => setF({ ...f, officeExt: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
            </Field>
          </fieldset>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-[13px] font-semibold">User Type</legend>
            <Field label="Role">
              <Select value={f.role} onValueChange={(v) => setF({ ...f, role: v as AppUser["role"] })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {USER_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Title">
              <Select value={f.title} onValueChange={(v) => setF({ ...f, title: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {USER_TITLES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Portal access" className="sm:col-span-2" hint="The role that decides what this user can see and do. Manage roles under Roles & permissions.">
              <Select value={f.roleKey ?? DEFAULT_PORTAL_ROLE[f.role]} onValueChange={(v) => setF({ ...f, roleKey: v })}>
                <SelectTrigger aria-label="Portal access">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {data.roles
                    .filter((r) => !r.isSuperAdmin || isSuperAdmin)
                    .map((r) => (
                      <SelectItem key={r.key} value={r.key}>
                        {r.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-[13px] font-semibold">Territory &amp; Group</legend>
            <Field label="Location" error={E("locationIds")}>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {diagoneLocations.map((l) => (
                  <CheckRow
                    key={l.id}
                    label={l.name}
                    checked={f.locationIds.includes(l.id)}
                    onChange={(v) => {
                      const ids = v ? [...f.locationIds, l.id] : f.locationIds.filter((x) => x !== l.id);
                      setF({ ...f, locationIds: ids, primaryLocationId: ids.includes(f.primaryLocationId ?? "") ? f.primaryLocationId : ids[0] });
                    }}
                  />
                ))}
              </div>
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Primary location">
                <Select value={f.primaryLocationId ?? ""} onValueChange={(v) => setF({ ...f, primaryLocationId: v })} disabled={f.locationIds.length === 0}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {f.locationIds.map((id) => (
                      <SelectItem key={id} value={id}>
                        {diagoneLocations.find((l) => l.id === id)?.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="State">
                <Input disabled value={primary ? STATE_NAMES[primary.address.state] : ""} />
              </Field>
              <Field label="City">
                <Input disabled value={primary?.address.city ?? ""} />
              </Field>
            </div>
            <Field label="Group">
              <div className="flex min-h-8 flex-wrap items-center gap-1.5 rounded-md border border-[#d0d5dd] px-2 py-1">
                {f.groupIds.map((g) => (
                  <span key={g} className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[12px]">
                    {data.groups.find((x) => x.id === g)?.name}
                    <button type="button" aria-label="Remove group" onClick={() => setF({ ...f, groupIds: f.groupIds.filter((x) => x !== g) })}>
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                <Select value="" onValueChange={(v) => setF({ ...f, groupIds: [...f.groupIds, v] })}>
                  <SelectTrigger className="-mx-2 h-6 w-[calc(100%+1rem)] flex-none border-0 px-3 shadow-none focus:ring-0">
                    <SelectValue placeholder="Add group" />
                  </SelectTrigger>
                  <SelectContent>
                    {data.groups
                      .filter((g) => !f.groupIds.includes(g.id))
                      .map((g) => (
                        <SelectItem key={g.id} value={g.id}>
                          {g.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </Field>
          </fieldset>
        </div>
      </DialogContent>
  );
}
