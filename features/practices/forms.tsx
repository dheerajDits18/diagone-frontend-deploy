"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import type {
  NotificationPrefs,
  Practice,
  PracticeContact,
  PracticeLocation,
  ReferringProvider,
} from "@/types/domain";
import { ApiError } from "@/lib/api";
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
import { FileDrop } from "@/components/shared/FileDrop";

export const US_STATES = ["TX", "OK", "LA", "NM", "AR"];
export const STATE_NAMES: Record<string, string> = {
  TX: "Texas",
  OK: "Oklahoma",
  LA: "Louisiana",
  NM: "New Mexico",
  AR: "Arkansas",
};

export const NOTIFY_LABELS: [keyof NotificationPrefs, string][] = [
  ["cancellations", "Cancellations/Reschedules"],
  ["finalResults", "Final Results"],
  ["scheduling", "Scheduling"],
  ["insurance", "Insurance Verification"],
  ["dailySummary", "Daily Summary"],
];

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const phoneOk = (v: string) => v.replace(/\D/g, "").length === 10;

export function formatPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/* ------------------------------------------------------------------------ */

/**
 * Runs a dialog's save. It answers false when the API refused it: api.ts has already said why, and the
 * dialog stays open with what was typed.
 */
export function useSaving() {
  const [saving, setSaving] = React.useState(false);
  const run = async (work: () => Promise<unknown>): Promise<boolean> => {
    setSaving(true);
    try {
      await work();
      return true;
    } catch (reason) {
      if (!(reason instanceof ApiError)) throw reason;
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { saving, run };
}

/** Where a new location is taken to be until addresses are looked up: near the practice's first one, or its state's largest city. */
const STATE_POINTS: Record<string, PracticeLocation["geo"]> = {
  TX: { lat: 29.76, lng: -95.37 },
  OK: { lat: 35.47, lng: -97.52 },
  LA: { lat: 29.95, lng: -90.07 },
  NM: { lat: 35.08, lng: -106.65 },
  AR: { lat: 34.75, lng: -92.29 },
};

/** Add New User (practice variant): user info, type, location and email notifications. */
export function ContactDialog(props: {
  practice: Practice;
  contact?: PracticeContact;
  /** A new contact has an empty ID. */ onSave: (
    contact: PracticeContact,
  ) => Promise<unknown>;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && (
        <ContactForm key={props.contact?.id ?? "new"} {...props} />
      )}
    </Dialog>
  );
}

function ContactForm({
  practice,
  contact,
  onSave,
  onOpenChange,
}: {
  practice: Practice;
  contact?: PracticeContact;
  onSave: (contact: PracticeContact) => Promise<unknown>;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { saving, run } = useSaving();
  const blank: PracticeContact = {
    id: "",
    name: "",
    email: "",
    phone: "",
    locationId: practice.locations[0]?.id ?? "",
    role: "Practice Staff",
    title: "",
    status: "active",
    notify: {
      cancellations: true,
      finalResults: true,
      scheduling: true,
      insurance: false,
      dailySummary: false,
    },
  };
  const [form, setForm] = React.useState<PracticeContact>(contact ?? blank);
  const [first, setFirst] = React.useState(contact?.name.split(" ")[0] ?? "");
  const [last, setLast] = React.useState(
    contact?.name.split(" ").slice(1).join(" ") ?? "",
  );
  const [tried, setTried] = React.useState(false);

  const errors = {
    first: !first.trim() ? "First name is required." : null,
    last: !last.trim() ? "Last name is required." : null,
    email: !emailOk(form.email) ? "Enter a valid email address." : null,
    phone: !phoneOk(form.phone) ? "Enter a 10-digit phone number." : null,
    title: !form.title.trim() ? "Title is required." : null,
    location: !form.locationId
      ? "Choose a location. Add one first if there is none."
      : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const loc = practice.locations.find((l) => l.id === form.locationId);

  const save = async () => {
    setTried(true);
    if (
      !valid ||
      !(await run(() =>
        onSave({ ...form, name: `${first.trim()} ${last.trim()}` }),
      ))
    )
      return;
    toast.success(contact ? "User updated" : "User added");
    onOpenChange(false);
  };

  return (
    <DialogContent
      title={contact ? "Edit user" : "Add New User"}
      className="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : contact ? "Save" : "Add"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[13px] font-semibold text-ink">
            User Info
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="First name" error={tried ? errors.first : null}>
              <Input
                value={first}
                onChange={(e) => setFirst(e.target.value)}
                invalid={tried && !!errors.first}
                placeholder="Enter first name"
              />
            </Field>
            <Field label="Last name" error={tried ? errors.last : null}>
              <Input
                value={last}
                onChange={(e) => setLast(e.target.value)}
                invalid={tried && !!errors.last}
                placeholder="Enter last name"
              />
            </Field>
            <Field label="Email" error={tried ? errors.email : null}>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                invalid={tried && !!errors.email}
                placeholder="name@practice.com"
              />
            </Field>
            <Field label="Phone" error={tried ? errors.phone : null}>
              <Input
                value={form.phone}
                onChange={(e) =>
                  setForm({ ...form, phone: formatPhone(e.target.value) })
                }
                placeholder="(512) 555-0100"
              />
            </Field>
          </div>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[13px] font-semibold text-ink">
            User Type
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="User type">
              <Select
                value={form.role}
                onValueChange={(v) =>
                  setForm({ ...form, role: v as PracticeContact["role"] })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Practice Admin">Practice Admin</SelectItem>
                  <SelectItem value="Practice Staff">Practice Staff</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Title" error={tried ? errors.title : null}>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                invalid={tried && !!errors.title}
                placeholder="e.g. Scheduler"
              />
            </Field>
            <Field label="Practice">
              <Input value={practice.name} disabled />
            </Field>
            <Field label="Status">
              <Select
                value={form.status}
                onValueChange={(v) =>
                  setForm({ ...form, status: v as PracticeContact["status"] })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[13px] font-semibold text-ink">
            Location
          </legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label="Location"
              className="sm:col-span-1"
              error={tried ? errors.location : null}
            >
              <Select
                value={form.locationId}
                onValueChange={(v) => setForm({ ...form, locationId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {practice.locations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="State">
              <Input
                value={
                  loc
                    ? (STATE_NAMES[loc.address.state] ?? loc.address.state)
                    : ""
                }
                disabled
              />
            </Field>
            <Field label="City">
              <Input value={loc?.address.city ?? ""} disabled />
            </Field>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold text-ink">
            Email Notification Settings
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {NOTIFY_LABELS.map(([k, label]) => (
              <CheckRow
                key={k}
                label={label}
                checked={form.notify[k]}
                onChange={(v) =>
                  setForm({ ...form, notify: { ...form.notify, [k]: v } })
                }
              />
            ))}
          </div>
        </fieldset>
      </div>
    </DialogContent>
  );
}

/* ------------------------------------------------------------------------ */

export function LocationDialog({
  practice,
  onSave,
  open,
  onOpenChange,
}: {
  practice: Practice;
  onSave: (location: Omit<PracticeLocation, "id">) => Promise<unknown>;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { saving, run } = useSaving();
  const blank = {
    name: "",
    line1: "",
    city: "",
    state: practice.locations[0]?.address.state ?? "TX",
    zip: "",
  };
  const [f, setF] = React.useState(blank);
  const [tried, setTried] = React.useState(false);
  const errors = {
    name: !f.name.trim() ? "Location name is required." : null,
    line1: !f.line1.trim() ? "Address is required." : null,
    city: !f.city.trim() ? "City is required." : null,
    zip: !/^\d{5}$/.test(f.zip) ? "Enter a 5-digit ZIP code." : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const save = async () => {
    setTried(true);
    if (!valid) return;
    const near = practice.locations.find(
      (l) => l.address.state === f.state,
    )?.geo;
    const name = f.name.trim();
    const saved = await run(() =>
      onSave({
        name,
        address: {
          line1: f.line1.trim(),
          city: f.city.trim(),
          state: f.state,
          zip: f.zip,
        },
        geo: near ?? STATE_POINTS[f.state] ?? STATE_POINTS.TX,
      }),
    );
    if (!saved) return;
    toast.success("Location added", { description: name });
    setF(blank);
    setTried(false);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add location"
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Add location"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Location name"
            className="sm:col-span-2"
            error={tried ? errors.name : null}
          >
            <Input
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              invalid={tried && !!errors.name}
              placeholder={`${practice.name} - Downtown`}
            />
          </Field>
          <Field
            label="Address"
            className="sm:col-span-2"
            error={tried ? errors.line1 : null}
          >
            <Input
              value={f.line1}
              onChange={(e) => setF({ ...f, line1: e.target.value })}
              invalid={tried && !!errors.line1}
              placeholder="Street address"
            />
          </Field>
          <Field label="City" error={tried ? errors.city : null}>
            <Input
              value={f.city}
              onChange={(e) => setF({ ...f, city: e.target.value })}
              invalid={tried && !!errors.city}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="State">
              <Select
                value={f.state}
                onValueChange={(v) => setF({ ...f, state: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[...new Set([...US_STATES, f.state])].map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="ZIP" error={tried ? errors.zip : null}>
              <Input
                value={f.zip}
                onChange={(e) =>
                  setF({
                    ...f,
                    zip: e.target.value.replace(/\D/g, "").slice(0, 5),
                  })
                }
                invalid={tried && !!errors.zip}
              />
            </Field>
          </div>
          <p className="text-[12px] text-subtle sm:col-span-2">
            Distances to testing locations are estimated for a new address.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------ */

export function ProviderDialog({
  practice,
  providers,
  onSave,
  open,
  onOpenChange,
}: {
  practice: Practice;
  providers: ReferringProvider[];
  onSave: (provider: Omit<ReferringProvider, "id">) => Promise<unknown>;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { saving, run } = useSaving();
  const [f, setF] = React.useState({
    first: "",
    last: "",
    email: "",
    phone: "",
    providerType: "Otolaryngologist",
    npi: "",
    title: "MD",
  });
  const [tried, setTried] = React.useState(false);
  const errors = {
    first: !f.first.trim() ? "First name is required." : null,
    last: !f.last.trim() ? "Last name is required." : null,
    email: !emailOk(f.email) ? "Enter a valid email address." : null,
    phone:
      f.phone && !phoneOk(f.phone) ? "Enter a 10-digit phone number." : null,
    npi: !/^\d{10}$/.test(f.npi)
      ? "NPI must be 10 digits."
      : providers.some((p) => p.npi === f.npi)
        ? "This NPI is already registered."
        : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const save = async () => {
    setTried(true);
    if (!valid) return;
    const p = {
      practiceId: practice.id,
      name: `Dr. ${f.first.trim()} ${f.last.trim()}`,
      npi: f.npi,
      title: `${f.title}, ${f.providerType}`,
      email: f.email,
      phone: f.phone,
      providerType: f.providerType,
    };
    if (!(await run(() => onSave(p)))) return;
    toast.success("Provider added", {
      description: `${p.name} can now be selected on orders.`,
    });
    setF({
      first: "",
      last: "",
      email: "",
      phone: "",
      providerType: "Otolaryngologist",
      npi: "",
      title: "MD",
    });
    setTried(false);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add provider"
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Add provider"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="First name" error={tried ? errors.first : null}>
            <Input
              value={f.first}
              onChange={(e) => setF({ ...f, first: e.target.value })}
              invalid={tried && !!errors.first}
            />
          </Field>
          <Field label="Last name" error={tried ? errors.last : null}>
            <Input
              value={f.last}
              onChange={(e) => setF({ ...f, last: e.target.value })}
              invalid={tried && !!errors.last}
            />
          </Field>
          <Field label="Email" error={tried ? errors.email : null}>
            <Input
              value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })}
              invalid={tried && !!errors.email}
            />
          </Field>
          <Field label="Phone" optional error={tried ? errors.phone : null}>
            <Input
              value={f.phone}
              onChange={(e) =>
                setF({ ...f, phone: formatPhone(e.target.value) })
              }
            />
          </Field>
          <Field label="Provider type">
            <Select
              value={f.providerType}
              onValueChange={(v) => setF({ ...f, providerType: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[
                  "Otolaryngologist",
                  "Neurotologist",
                  "Neurologist",
                  "Audiologist",
                  "Primary care",
                ].map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Credentials">
            <Select
              value={f.title}
              onValueChange={(v) => setF({ ...f, title: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["MD", "DO", "AuD", "NP", "PA"].map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field
            label="NPI number"
            className="sm:col-span-2"
            error={tried ? errors.npi : null}
            hint="10-digit National Provider Identifier"
          >
            <Input
              value={f.npi}
              onChange={(e) =>
                setF({
                  ...f,
                  npi: e.target.value.replace(/\D/g, "").slice(0, 10),
                })
              }
              invalid={tried && !!errors.npi}
              className="num"
            />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------ */

export function BulkUploadDialog({
  what,
  open,
  onOpenChange,
}: {
  what: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [file, setFile] = React.useState<string | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) setFile(null);
      }}
    >
      <DialogContent
        title={`Bulk upload ${what}`}
        description="Upload a CSV that follows the template. Rows are checked before anything is saved."
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={!file}
              onClick={() => {
                toast.success(
                  `${what[0].toUpperCase() + what.slice(1)} queued for import`,
                  { description: `${file}: rows will appear once validated.` },
                );
                onOpenChange(false);
                setFile(null);
              }}
            >
              Upload
            </Button>
          </>
        }
      >
        <FileDrop
          accept=".csv,text/csv"
          formats="CSV"
          sampleName={`${what.replace(/\s/g, "_")}_import.csv`}
          onFile={(f) => setFile(f.name)}
        />
        {file && <p className="mt-2 text-[12.5px] text-primary">{file}</p>}
        <button
          type="button"
          className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-primary hover:underline"
          onClick={() =>
            toast.info("Template downloaded", {
              description: `${what.replace(/\s/g, "_")}_template.csv`,
            })
          }
        >
          <Download className="size-3.5" /> Download template
        </button>
      </DialogContent>
    </Dialog>
  );
}
