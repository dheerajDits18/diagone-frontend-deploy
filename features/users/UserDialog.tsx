"use client";

import * as React from "react";
import type { LicenceProfession } from "@/types/domain";
import { useCatalog } from "@/context/Catalog";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CheckRow, Field } from "@/components/shared/Form";
import { formatPhone, STATE_NAMES } from "@/features/practices/forms";
import { listAll } from "@/lib/api";
import { useLoad } from "@/lib/use-load";
import {
  useCompanyRoles,
  usersApi,
  type ApiUser,
  type UserInput,
} from "@/lib/users-api";

export const USER_TITLES = [
  "Operations lead",
  "Scheduling coordinator",
  "Insurance specialist",
  "Practice user",
  "Lead technician",
  "Otolaryngologist",
  "Neurotologist",
];

/**
 * Add or edit a company user. Saving goes to the API, which checks every field again and the links each
 * role needs (a practice, a technician profile or a location). A new user gets a set-password link; the
 * API's reply says whether it was emailed, and that is the message shown.
 */
export function UserDialog(props: {
  user?: ApiUser;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: (user: ApiUser) => void;
}) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <UserForm key={props.user?.id ?? "new"} {...props} />}
    </Dialog>
  );
}

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  officePhone: string;
  officeExt: string;
  title: string;
  roleKey: string;
  locationIds: string[];
  primaryLocationId: string;
  practiceId: string;
  referringProviderId: string;
  technicianId: string;
  licenceProfession: "" | LicenceProfession;
  licenceNumber: string;
  licenceState: string;
  licenceExpiresOn: string;
}

const NONE = "__none";

const same = (a: unknown, b: unknown) =>
  Array.isArray(a) || Array.isArray(b)
    ? [...((a as string[]) ?? [])].sort().join() ===
      [...((b as string[]) ?? [])].sort().join()
    : (a && typeof a === "object") || (b && typeof b === "object")
      ? JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
      : (a ?? "") === (b ?? "");

/** The fields of `input` that differ from the saved user. An empty optional field is left as it is. */
function changedFields(user: ApiUser, input: UserInput): Partial<UserInput> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (!same((user as unknown as Record<string, unknown>)[key], value))
      out[key] = value;
  }
  return out as Partial<UserInput>;
}
const phoneOk = (v: string) => !v || v.replace(/\D/g, "").length === 10;
const opt = (v: string) => (v.trim() ? v.trim() : undefined);

function UserForm({
  user,
  onOpenChange,
  onSaved,
}: {
  user?: ApiUser;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: (user: ApiUser) => void;
}) {
  const catalog = useCatalog();
  const roles = useCompanyRoles();
  const locations = catalog.reference?.diagoneLocations ?? [];
  const technicians = catalog.reference?.technicians ?? [];
  const [f, setF] = React.useState<FormState>(() => ({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    officePhone: user?.officePhone ?? "",
    officeExt: user?.officeExt ?? "",
    title: user?.title ?? "",
    roleKey: user?.roleKey ?? "",
    locationIds: user?.locationIds ?? [],
    primaryLocationId: user?.primaryLocationId ?? user?.locationIds[0] ?? "",
    practiceId: user?.practiceId ?? "",
    referringProviderId: user?.referringProviderId ?? "",
    technicianId: user?.technicianId ?? "",
    licenceProfession: user?.licence?.profession ?? "",
    licenceNumber: user?.licence?.number ?? "",
    licenceState: user?.licence?.state ?? "",
    licenceExpiresOn: user?.licence?.expiresOn ?? "",
  }));
  const [tried, setTried] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const role = roles.roles.find((r) => r.key === f.roleKey);
  const scope = role?.scope;
  // L3: a role that signs as the lab's specialist needs a licence to sign.
  const signsLab = !!role?.permissions.includes("report:sign_lab");
  const licenceParts = [
    f.licenceProfession,
    f.licenceNumber.trim(),
    f.licenceState.trim(),
    f.licenceExpiresOn,
  ];
  const licenceFilled = licenceParts.every(Boolean);
  const licenceStarted = licenceParts.some(Boolean);
  // A technician profile has one login. Offer only profiles no other user holds.
  const linked = useLoad<ApiUser[]>(
    scope === "assigned" ? "users:technician-links" : null,
    () => listAll<ApiUser>("users"),
  );
  const taken = new Set(
    (linked.data ?? [])
      .filter((u) => u.technicianId && u.id !== user?.id)
      .map((u) => u.technicianId!),
  );
  const freeTechnicians = technicians.filter((t) => !taken.has(t.id));
  const providers = catalog.providers.filter(
    (p) => p.practiceId === f.practiceId,
  );

  const errors = {
    firstName: !f.firstName.trim() ? "First name is required." : null,
    lastName: !f.lastName.trim() ? "Last name is required." : null,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())
      ? "Enter a valid email."
      : null,
    phone: !phoneOk(f.phone) ? "Enter a 10-digit phone number." : null,
    officePhone: !phoneOk(f.officePhone)
      ? "Enter a 10-digit office phone."
      : null,
    roleKey: !f.roleKey ? "Choose the user's portal access." : null,
    practiceId:
      scope === "practice" && !f.practiceId
        ? "Choose the practice this user works for."
        : null,
    technicianId:
      scope === "assigned" && !f.technicianId
        ? "Choose the technician profile for this user."
        : null,
    locationIds:
      scope === "location" && f.locationIds.length === 0
        ? "Pick at least one location."
        : null,
    licence:
      signsLab && licenceStarted && !licenceFilled
        ? "Fill in all four licence details, or leave them all empty."
        : signsLab &&
            f.licenceState.trim() &&
            !/^[A-Za-z]{2}$/.test(f.licenceState.trim())
          ? "Use the two-letter state code, for example TX."
          : null,
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  const primary =
    locations.find((l) => l.id === f.primaryLocationId) ??
    locations.find((l) => l.id === f.locationIds[0]);
  const usesLocations = scope === "location" || scope === "all";

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean) || busy) return;
    // Only the links the chosen role uses are sent; the API refuses a link to another company's record.
    const locationIds = usesLocations ? f.locationIds : [];
    const input: UserInput = {
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      email: f.email.trim(),
      phone: opt(f.phone),
      officePhone: opt(f.officePhone),
      officeExt: opt(f.officeExt),
      title: opt(f.title),
      roleKey: f.roleKey,
      locationIds,
      primaryLocationId: locationIds.length
        ? (primary?.id ?? locationIds[0])
        : undefined,
      state: locationIds.length && primary ? primary.address.state : undefined,
      city: locationIds.length && primary ? primary.address.city : undefined,
      practiceId: scope === "practice" ? f.practiceId : undefined,
      referringProviderId:
        scope === "practice" ? opt(f.referringProviderId) : undefined,
      technicianId: scope === "assigned" ? f.technicianId : undefined,
      licence:
        signsLab && licenceFilled
          ? {
              profession: f.licenceProfession as LicenceProfession,
              number: f.licenceNumber.trim(),
              state: f.licenceState.trim().toUpperCase(),
              expiresOn: f.licenceExpiresOn,
            }
          : user?.licence
            ? null
            : undefined,
    };
    setBusy(true);
    try {
      // The API's reply message (shown by the client) says what happened, including whether an email went out.
      if (!user) {
        onSaved(await usersApi.create(input));
        return;
      }
      // An edit sends only what changed, so the activity log names only the fields that did.
      const changes = changedFields(user, input);
      onSaved(
        Object.keys(changes).length
          ? await usersApi.update(user.id, changes)
          : user,
      );
    } catch {
      // The client has shown the error. Keep the dialog open with what was typed.
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent
      title={user ? "Edit user" : "Add New User"}
      className="max-w-2xl"
      footer={
        <>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || roles.status !== "ready"}>
            {busy ? "Saving…" : user ? "Save" : "Add"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <fieldset className="grid gap-3 sm:grid-cols-2" disabled={busy}>
          <legend className="mb-2 text-[13px] font-semibold">User Info</legend>
          <Field label="First name" error={E("firstName")}>
            <Input
              value={f.firstName}
              onChange={(e) => setF({ ...f, firstName: e.target.value })}
              invalid={!!E("firstName")}
            />
          </Field>
          <Field label="Last name" error={E("lastName")}>
            <Input
              value={f.lastName}
              onChange={(e) => setF({ ...f, lastName: e.target.value })}
              invalid={!!E("lastName")}
            />
          </Field>
          <Field
            label="Email"
            error={E("email")}
            hint={
              user ? undefined : "The set-password link is for this address."
            }
          >
            <Input
              type="email"
              value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })}
              invalid={!!E("email")}
            />
          </Field>
          <Field label="Phone" optional error={E("phone")}>
            <Input
              value={f.phone}
              onChange={(e) =>
                setF({ ...f, phone: formatPhone(e.target.value) })
              }
              invalid={!!E("phone")}
            />
          </Field>
          <Field label="Office phone" optional error={E("officePhone")}>
            <Input
              value={f.officePhone}
              onChange={(e) =>
                setF({ ...f, officePhone: formatPhone(e.target.value) })
              }
              invalid={!!E("officePhone")}
            />
          </Field>
          <Field label="Office ext" optional>
            <Input
              value={f.officeExt}
              onChange={(e) =>
                setF({
                  ...f,
                  officeExt: e.target.value.replace(/\D/g, "").slice(0, 5),
                })
              }
            />
          </Field>
        </fieldset>

        <fieldset className="grid gap-3 sm:grid-cols-2" disabled={busy}>
          <legend className="mb-2 text-[13px] font-semibold">User Type</legend>
          <Field label="Title" optional>
            <Select
              value={f.title || NONE}
              onValueChange={(v) => setF({ ...f, title: v === NONE ? "" : v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>No title</SelectItem>
                {[
                  ...new Set([...USER_TITLES, ...(f.title ? [f.title] : [])]),
                ].map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field
            label="Portal access"
            className="sm:col-span-2"
            error={E("roleKey") ?? roles.error}
            hint="The role that decides what this user can see and do. Manage roles under Roles & permissions."
          >
            <Select
              value={f.roleKey}
              onValueChange={(v) => setF({ ...f, roleKey: v })}
              disabled={roles.status !== "ready"}
            >
              <SelectTrigger aria-label="Portal access">
                <SelectValue
                  placeholder={
                    roles.status === "loading" ? "Loading roles…" : "Select"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {roles.roles.map((r) => (
                  <SelectItem key={r.key} value={r.key}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {scope === "practice" && (
            <>
              <Field label="Practice" error={E("practiceId")}>
                <Select
                  value={f.practiceId}
                  onValueChange={(v) =>
                    setF({ ...f, practiceId: v, referringProviderId: "" })
                  }
                >
                  <SelectTrigger aria-label="Practice">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {catalog.practices.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Referring provider"
                optional
                hint="For a doctor who signs reports."
              >
                <Select
                  value={f.referringProviderId || NONE}
                  onValueChange={(v) =>
                    setF({ ...f, referringProviderId: v === NONE ? "" : v })
                  }
                  disabled={!f.practiceId}
                >
                  <SelectTrigger aria-label="Referring provider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>None</SelectItem>
                    {providers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </>
          )}
          {scope === "assigned" && (
            <Field
              label="Technician profile"
              className="sm:col-span-2"
              error={E("technicianId")}
              hint={
                linked.status === "ready" && freeTechnicians.length === 0
                  ? "Every technician profile already has a login. Add the technician first, or change the role."
                  : linked.status === "error"
                    ? "The technician list could not be checked. Try again."
                    : "The technician whose visits this user sees. Profiles that already have a login are not listed."
              }
            >
              <Select
                value={f.technicianId}
                onValueChange={(v) => setF({ ...f, technicianId: v })}
                disabled={linked.status !== "ready"}
              >
                <SelectTrigger aria-label="Technician profile">
                  <SelectValue
                    placeholder={
                      linked.status === "loading" ? "Loading…" : "Select"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {freeTechnicians.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                      {catalog.location(t.locationId)
                        ? ` · ${catalog.location(t.locationId)!.name}`
                        : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </fieldset>

        {signsLab && (
          <fieldset className="space-y-3" disabled={busy}>
            <legend className="mb-2 text-[13px] font-semibold">Licence</legend>
            <p className="text-[12px] text-subtle">
              Needed to sign test reports as the lab&apos;s specialist. Signing
              is refused while any part is missing or the licence has expired.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Profession" error={E("licence")}>
                <Select
                  value={f.licenceProfession || NONE}
                  onValueChange={(v) =>
                    setF({
                      ...f,
                      licenceProfession:
                        v === NONE ? "" : (v as LicenceProfession),
                    })
                  }
                >
                  <SelectTrigger aria-label="Profession">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not set</SelectItem>
                    <SelectItem value="audiologist">Audiologist</SelectItem>
                    <SelectItem value="physician">Physician</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Licence number">
                <Input
                  value={f.licenceNumber}
                  maxLength={40}
                  onChange={(e) =>
                    setF({ ...f, licenceNumber: e.target.value })
                  }
                />
              </Field>
              <Field label="State">
                <Input
                  value={f.licenceState}
                  maxLength={2}
                  placeholder="TX"
                  onChange={(e) =>
                    setF({ ...f, licenceState: e.target.value.toUpperCase() })
                  }
                />
              </Field>
              <Field label="Expires on">
                <Input
                  type="date"
                  value={f.licenceExpiresOn}
                  onChange={(e) =>
                    setF({ ...f, licenceExpiresOn: e.target.value })
                  }
                />
              </Field>
            </div>
          </fieldset>
        )}

        {usesLocations && (
          <fieldset className="space-y-3" disabled={busy}>
            <legend className="mb-2 text-[13px] font-semibold">
              Territory
            </legend>
            <Field
              label="Location"
              optional={scope !== "location"}
              error={E("locationIds")}
            >
              <div className="grid gap-1.5 sm:grid-cols-2">
                {locations.map((l) => (
                  <CheckRow
                    key={l.id}
                    label={l.name}
                    checked={f.locationIds.includes(l.id)}
                    onChange={(v) => {
                      const ids = v
                        ? [...f.locationIds, l.id]
                        : f.locationIds.filter((x) => x !== l.id);
                      setF({
                        ...f,
                        locationIds: ids,
                        primaryLocationId: ids.includes(f.primaryLocationId)
                          ? f.primaryLocationId
                          : (ids[0] ?? ""),
                      });
                    }}
                  />
                ))}
              </div>
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Primary location">
                <Select
                  value={f.primaryLocationId}
                  onValueChange={(v) => setF({ ...f, primaryLocationId: v })}
                  disabled={f.locationIds.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {f.locationIds.map((id) => (
                      <SelectItem key={id} value={id}>
                        {catalog.location(id)?.name ?? id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="State">
                <Input
                  disabled
                  value={
                    primary
                      ? (STATE_NAMES[primary.address.state] ??
                        primary.address.state)
                      : ""
                  }
                />
              </Field>
              <Field label="City">
                <Input disabled value={primary?.address.city ?? ""} />
              </Field>
            </div>
          </fieldset>
        )}
      </div>
    </DialogContent>
  );
}
