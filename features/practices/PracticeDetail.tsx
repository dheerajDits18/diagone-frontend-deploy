"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import {
  ExternalLink,
  Layers,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type { Patient, Practice, PracticeContact } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Section } from "@/components/shared/Section";
import {
  CheckRow,
  Field,
  InfoRows,
  RadioGroup,
  SearchInput,
  Toggle,
} from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { FileDrop } from "@/components/shared/FileDrop";
import { MaskedField } from "@/components/shared/MaskedField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { LineTabs, RailTabs } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  PatientForm,
  blankPatient,
  patientErrors,
  type PatientDraft,
} from "@/features/orders/PatientForm";
import {
  BulkUploadDialog,
  ContactDialog,
  LocationDialog,
  ProviderDialog,
  NOTIFY_LABELS,
  formatPhone,
} from "./forms";
import { PRACTICE_STATUS, SPECIALTIES } from "./PracticesList";
import { testCatalog } from "@/mockData";
import { windowById } from "@/lib/scheduling";
import { DEMO_TODAY, fmtStamp, fmtTime, fmtUS } from "@/lib/dates";
import { cn, formatCurrency, uid } from "@/lib/utils";

type AdminTab = "overview" | "contacts" | "location" | "documents" | "pricing";
type OfficeTab =
  | "overview"
  | "contacts"
  | "patients"
  | "providers"
  | "location"
  | "documents"
  | "summary";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function PracticeDetail({
  practice,
  mode,
}: {
  practice: Practice;
  mode: "admin" | "office";
}) {
  const [adminTab, setAdminTab] = React.useState<AdminTab>("overview");
  const [officeTab, setOfficeTab] = React.useState<OfficeTab>("overview");
  const [invite, setInvite] = React.useState(false);

  if (mode === "admin") {
    return (
      <div>
        <PageHeader
          title={practice.name}
          crumbs={[
            { label: "Practices", to: "practices" },
            { label: practice.name },
          ]}
          meta={
            <Pill tone={PRACTICE_STATUS[practice.status].tone}>
              {PRACTICE_STATUS[practice.status].label}
            </Pill>
          }
          actions={
            <Button variant="outline-primary" onClick={() => setInvite(true)}>
              <Send className="!size-3.5" /> Send onboarding link
            </Button>
          }
          tabs={
            <LineTabs<AdminTab>
              value={adminTab}
              onChange={setAdminTab}
              tabs={[
                { value: "overview", label: "Overview" },
                { value: "contacts", label: "Contacts" },
                { value: "location", label: "Location" },
                { value: "documents", label: "Documents" },
                { value: "pricing", label: "Pricing" },
              ]}
            />
          }
        />
        <PageBody>
          {adminTab === "overview" && (
            <OverviewTab practice={practice} mode={mode} />
          )}
          {adminTab === "contacts" && <ContactsTab practice={practice} />}
          {adminTab === "location" && <LocationTab practice={practice} />}
          {adminTab === "documents" && <DocumentsTab practice={practice} />}
          {adminTab === "pricing" && <PricingTab practice={practice} />}
        </PageBody>
        <InviteDialog
          practice={practice}
          open={invite}
          onOpenChange={setInvite}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Office"
        meta={<span className="text-[13px] text-subtle">{practice.name}</span>}
        actions={
          <Button variant="outline" onClick={() => navigateTo("onboarding")}>
            Onboarding process
          </Button>
        }
      />
      <PageBody>
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="lg:pt-1">
            <RailTabs<OfficeTab>
              value={officeTab}
              onChange={setOfficeTab}
              tabs={[
                { value: "overview", label: "Overview" },
                { value: "contacts", label: "Contacts" },
                { value: "patients", label: "Patients" },
                { value: "providers", label: "Providers" },
                { value: "location", label: "Location" },
                { value: "documents", label: "Documents" },
                { value: "summary", label: "Daily summary" },
              ]}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-4">
            {officeTab === "overview" && (
              <OverviewTab practice={practice} mode={mode} />
            )}
            {officeTab === "contacts" && <ContactsTab practice={practice} />}
            {officeTab === "patients" && <PatientsTab practice={practice} />}
            {officeTab === "providers" && <ProvidersTab practice={practice} />}
            {officeTab === "location" && <LocationTab practice={practice} />}
            {officeTab === "documents" && <DocumentsTab practice={practice} />}
            {officeTab === "summary" && <DailySummaryTab practice={practice} />}
          </div>
        </div>
      </PageBody>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function OverviewTab({
  practice,
  mode,
}: {
  practice: Practice;
  mode: "admin" | "office";
}) {
  const data = useData();
  const [editing, setEditing] = React.useState(false);
  const [f, setF] = React.useState(practice);
  const [tried, setTried] = React.useState(false);

  const errors = {
    name: !f.name.trim() ? "Name is required." : null,
    phone:
      f.phone.replace(/\D/g, "").length !== 10
        ? "Enter a 10-digit phone number."
        : null,
    fax:
      f.fax.replace(/\D/g, "").length !== 10
        ? "Enter a 10-digit fax number."
        : null,
    reportEmail: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.reportEmail)
      ? "Enter a valid email."
      : null,
    taxId:
      f.taxId && !/^\d{2}-\d{7}$/.test(f.taxId)
        ? "Use the format 12-3456789."
        : null,
    hours:
      f.workingHours.start >= f.workingHours.end
        ? "Closing time must be after opening time."
        : null,
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  const panel = practice.customPanel.filter((c) => c.inPanel);
  const startEdit = () => {
    setF(practice);
    setEditing(true);
  };

  if (!editing) {
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Practice information" onEdit={startEdit}>
          <InfoRows
            labelWidth="w-36"
            rows={[
              ["Name", practice.name],
              ["Clinic specialty", practice.specialty],
              [
                "Office phone",
                <span key="p" className="num">
                  {practice.phone}
                </span>,
              ],
              [
                "Office fax",
                <span key="f" className="num">
                  {practice.fax}
                </span>,
              ],
              ["Report email", practice.reportEmail],
              [
                "Web address",
                practice.website ? (
                  <a
                    key="w"
                    className="text-primary hover:underline"
                    href={practice.website}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {practice.website}
                  </a>
                ) : (
                  "—"
                ),
              ],
              ["PTAN", practice.ptan ?? "—"],
              ["Tax ID", practice.taxId ?? "—"],
              [
                "Billing address",
                practice.billingAddress
                  ? `${practice.billingAddress.line1}, ${practice.billingAddress.city}, ${practice.billingAddress.state} ${practice.billingAddress.zip}`
                  : "—",
              ],
            ]}
          />
        </Section>
        <div className="space-y-4">
          <Section title="Practice details" onEdit={startEdit}>
            <InfoRows
              labelWidth="w-36"
              rows={[
                [
                  "Status",
                  <Pill key="s" tone={PRACTICE_STATUS[practice.status].tone}>
                    {PRACTICE_STATUS[practice.status].label}
                  </Pill>,
                ],
                [
                  "Billing type",
                  practice.billingType === "by_test" ? "By test" : "By patient",
                ],
                [
                  "Two-factor sign-in",
                  practice.requiresTwoFactor ? "Required" : "Optional",
                ],
                [
                  "Color config",
                  <span key="c" className="inline-flex items-center gap-2">
                    <span
                      className="size-3 rounded-full"
                      style={{ background: practice.color }}
                    />
                    {practice.color}
                  </span>,
                ],
                ["Transaction ID", practice.transactionId ?? "—"],
              ]}
            />
          </Section>
          <Section title="Practice working" onEdit={startEdit}>
            <InfoRows
              labelWidth="w-36"
              rows={[
                [
                  "Hours",
                  <span key="h" className="num">
                    {fmtTime(practice.workingHours.start)} –{" "}
                    {fmtTime(practice.workingHours.end)}
                  </span>,
                ],
                ["Working days", practice.workingHours.days.join(", ")],
              ]}
            />
          </Section>
        </div>
        <Section
          title="Custom panel"
          className="xl:col-span-2"
          actions={
            mode === "admin" ? (
              <span className="text-[12px] text-subtle">
                Edit tests and prices on the Pricing tab
              </span>
            ) : undefined
          }
        >
          {panel.length === 0 ? (
            <p className="text-[12.5px] text-subtle">
              No tests in this practice&apos;s panel yet.
            </p>
          ) : (
            <ul className="grid gap-x-6 gap-y-2 text-[12.5px] sm:grid-cols-2 lg:grid-cols-3">
              {panel.map((c) => {
                const t = testCatalog.find((x) => x.id === c.testId)!;
                return (
                  <li key={c.testId} className="flex gap-3">
                    <span className="num w-12 shrink-0 font-medium text-subtle">
                      {t.cpt}
                    </span>
                    <span>{t.name}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>
    );
  }

  return (
    <section className="rounded-md border border-hairline bg-surface">
      <div className="grid gap-6 p-5 xl:grid-cols-2">
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[15px] font-semibold">
            Practice information
          </legend>
          <Field label="Name" error={E("name")}>
            <Input
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              invalid={!!E("name")}
            />
          </Field>
          <Field label="Clinic specialty">
            <Select
              value={f.specialty}
              onValueChange={(v) => setF({ ...f, specialty: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SPECIALTIES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Office phone" error={E("phone")}>
              <Input
                value={f.phone}
                onChange={(e) =>
                  setF({ ...f, phone: formatPhone(e.target.value) })
                }
                invalid={!!E("phone")}
              />
            </Field>
            <Field label="Office fax" error={E("fax")}>
              <Input
                value={f.fax}
                onChange={(e) =>
                  setF({ ...f, fax: formatPhone(e.target.value) })
                }
                invalid={!!E("fax")}
              />
            </Field>
          </div>
          <Field
            label="Report email"
            error={E("reportEmail")}
            hint="Final reports are emailed here and faxed to the office fax."
          >
            <Input
              value={f.reportEmail}
              onChange={(e) => setF({ ...f, reportEmail: e.target.value })}
              invalid={!!E("reportEmail")}
            />
          </Field>
          <Field label="Web address" optional>
            <Input
              value={f.website ?? ""}
              onChange={(e) => setF({ ...f, website: e.target.value })}
              placeholder="https://"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="PTAN" optional>
              <Input
                value={f.ptan ?? ""}
                onChange={(e) =>
                  setF({ ...f, ptan: e.target.value.toUpperCase() })
                }
              />
            </Field>
            <Field label="Tax ID" optional error={E("taxId")}>
              <Input
                value={f.taxId ?? ""}
                onChange={(e) => setF({ ...f, taxId: e.target.value })}
                invalid={!!E("taxId")}
                placeholder="12-3456789"
              />
            </Field>
          </div>
          <Field label="Billing address" optional>
            <Input
              value={f.billingAddress?.line1 ?? ""}
              onChange={(e) =>
                setF({
                  ...f,
                  billingAddress: {
                    ...(f.billingAddress ?? { city: "", state: "TX", zip: "" }),
                    line1: e.target.value,
                  },
                })
              }
              placeholder="Address"
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Input
              aria-label="City"
              value={f.billingAddress?.city ?? ""}
              onChange={(e) =>
                setF({
                  ...f,
                  billingAddress: {
                    ...(f.billingAddress ?? {
                      line1: "",
                      state: "TX",
                      zip: "",
                    }),
                    city: e.target.value,
                  },
                })
              }
              placeholder="City"
            />
            <Input
              aria-label="State"
              value={f.billingAddress?.state ?? ""}
              onChange={(e) =>
                setF({
                  ...f,
                  billingAddress: {
                    ...(f.billingAddress ?? { line1: "", city: "", zip: "" }),
                    state: e.target.value.toUpperCase().slice(0, 2),
                  },
                })
              }
              placeholder="State"
            />
            <Input
              aria-label="ZIP"
              value={f.billingAddress?.zip ?? ""}
              onChange={(e) =>
                setF({
                  ...f,
                  billingAddress: {
                    ...(f.billingAddress ?? {
                      line1: "",
                      city: "",
                      state: "TX",
                    }),
                    zip: e.target.value.replace(/\D/g, "").slice(0, 5),
                  },
                })
              }
              placeholder="ZIP"
            />
          </div>
        </fieldset>
        <div className="space-y-6">
          <fieldset className="space-y-3">
            <legend className="mb-2 text-[15px] font-semibold">
              Practice details
            </legend>
            <Field label="Status">
              <RadioGroup
                name="pstatus"
                value={f.status}
                disabled={mode === "office"}
                onChange={(v) => setF({ ...f, status: v })}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                  { value: "onboarding", label: "Onboarding" },
                ]}
              />
            </Field>
            <Field label="Billing type">
              <RadioGroup
                name="billing"
                value={f.billingType}
                disabled={mode === "office"}
                onChange={(v) => setF({ ...f, billingType: v })}
                options={[
                  { value: "by_test", label: "By test" },
                  { value: "by_patient", label: "By patient" },
                ]}
              />
            </Field>
            <CheckRow
              label="Require two-factor sign-in for this practice"
              checked={f.requiresTwoFactor}
              onChange={(v) => setF({ ...f, requiresTwoFactor: v })}
            />
            <Field label="Color config">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={f.color}
                  onChange={(e) => setF({ ...f, color: e.target.value })}
                  className="h-8 w-12 cursor-pointer rounded border border-hairline"
                  aria-label="Practice colour"
                />
                <span className="num text-[12.5px] text-subtle">{f.color}</span>
              </div>
            </Field>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-[15px] font-semibold">
              Invoice information
            </legend>
            <Field label="Transaction ID" optional>
              <Input
                value={f.transactionId ?? ""}
                disabled={mode === "office"}
                onChange={(e) => setF({ ...f, transactionId: e.target.value })}
                className="num"
              />
            </Field>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-[15px] font-semibold">
              Practice working
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <Field label="From" error={E("hours")}>
                <Input
                  type="time"
                  value={f.workingHours.start}
                  onChange={(e) =>
                    setF({
                      ...f,
                      workingHours: {
                        ...f.workingHours,
                        start: e.target.value,
                      },
                    })
                  }
                />
              </Field>
              <Field label="To">
                <Input
                  type="time"
                  value={f.workingHours.end}
                  onChange={(e) =>
                    setF({
                      ...f,
                      workingHours: { ...f.workingHours, end: e.target.value },
                    })
                  }
                />
              </Field>
            </div>
            <div className="flex flex-wrap gap-4">
              {DAYS.map((d) => (
                <CheckRow
                  key={d}
                  label={d}
                  checked={f.workingHours.days.includes(d)}
                  onChange={(v) =>
                    setF({
                      ...f,
                      workingHours: {
                        ...f.workingHours,
                        days: v
                          ? DAYS.filter(
                              (x) => x === d || f.workingHours.days.includes(x),
                            )
                          : f.workingHours.days.filter((x) => x !== d),
                      },
                    })
                  }
                />
              ))}
            </div>
          </fieldset>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-hairline px-5 py-3">
        <Button
          variant="outline"
          onClick={() => {
            setEditing(false);
            setTried(false);
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={() => {
            setTried(true);
            if (Object.values(errors).some(Boolean))
              return toast.error("Please fix the highlighted fields");
            const { id: _id, ...patch } = f;
            void _id;
            data.updatePractice(practice.id, patch);
            setEditing(false);
            setTried(false);
            toast.success("Practice saved", { description: practice.name });
          }}
        >
          Save
        </Button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */

function ContactsTab({ practice }: { practice: Practice }) {
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<PracticeContact | undefined>();
  const [open, setOpen] = React.useState(false);
  const [bulk, setBulk] = React.useState(false);
  const rows = practice.contacts.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q.toLowerCase()) ||
      c.email.includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search contacts"
          className="w-64"
        />
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={() => setBulk(true)}>
            <Upload className="!size-3.5" /> Bulk upload
          </Button>
          <Button
            onClick={() => {
              setEditing(undefined);
              setOpen(true);
            }}
          >
            <Plus /> Add user
          </Button>
        </div>
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>Name</TH>
              <TH>Email</TH>
              <TH>Phone</TH>
              <TH>Location</TH>
              <TH>User type</TH>
              <TH>Notifications</TH>
              <TH>Status</TH>
              <TH className="w-10" />
            </TR>
          </THead>
          <TBody>
            {rows.map((c) => (
              <TR key={c.id} className="hover:bg-slate-50">
                <TD className="font-medium">
                  {c.name}
                  <span className="block text-[11.5px] font-normal text-subtle">
                    {c.title}
                  </span>
                </TD>
                <TD>{c.email}</TD>
                <TD className="num">{c.phone || "—"}</TD>
                <TD>
                  {practice.locations.find((l) => l.id === c.locationId)
                    ?.name ?? "All locations"}
                </TD>
                <TD>{c.role}</TD>
                <TD className="text-[12px] text-subtle">
                  {NOTIFY_LABELS.filter(([k]) => c.notify[k]).length} of{" "}
                  {NOTIFY_LABELS.length}
                </TD>
                <TD>
                  <Pill tone={c.status === "active" ? "blue" : "neutral"}>
                    {c.status === "active" ? "Active" : "Inactive"}
                  </Pill>
                </TD>
                <TD>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Edit ${c.name}`}
                    onClick={() => {
                      setEditing(c);
                      setOpen(true);
                    }}
                  >
                    <Pencil className="!size-3.5" />
                  </Button>
                </TD>
              </TR>
            ))}
            {rows.length === 0 && (
              <TR>
                <TD colSpan={8} className="py-10 text-center text-subtle">
                  No contacts yet. Add the people who should receive orders,
                  results and notices.
                </TD>
              </TR>
            )}
          </TBody>
        </Table>
      </section>
      <ContactDialog
        practice={practice}
        contact={editing}
        open={open}
        onOpenChange={setOpen}
      />
      <BulkUploadDialog what="contacts" open={bulk} onOpenChange={setBulk} />
    </>
  );
}

/* ------------------------------------------------------------------------ */

function LocationTab({ practice }: { practice: Practice }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus /> Add location
        </Button>
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>Name</TH>
              <TH>Address</TH>
              <TH>Phone</TH>
              <TH>Total users</TH>
              <TH className="w-10">Action</TH>
            </TR>
          </THead>
          <TBody>
            {practice.locations.map((l) => (
              <TR key={l.id}>
                <TD className="font-medium">{l.name}</TD>
                <TD>
                  {l.address.line1 ? `${l.address.line1}, ` : ""}
                  {l.address.city}, {l.address.state} {l.address.zip}
                </TD>
                <TD className="num">{practice.phone}</TD>
                <TD className="num">
                  {
                    practice.contacts.filter((c) => c.locationId === l.id)
                      .length
                  }
                </TD>
                <TD>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Edit ${l.name}`}
                    onClick={() =>
                      toast.info("Location editing", {
                        description:
                          "Address changes are reviewed by Diagone operations.",
                      })
                    }
                  >
                    <Pencil className="!size-3.5" />
                  </Button>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </section>
      <LocationDialog practice={practice} open={open} onOpenChange={setOpen} />
    </>
  );
}

/* ------------------------------------------------------------------------ */

function DocumentsTab({ practice }: { practice: Practice }) {
  const data = useData();
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>File name</TH>
              <TH>Uploaded by</TH>
              <TH>Uploaded</TH>
              <TH className="text-right">Size</TH>
              <TH className="w-20" />
            </TR>
          </THead>
          <TBody>
            {practice.documents.map((d) => (
              <TR key={d.id}>
                <TD className="font-medium text-primary">{d.fileName}</TD>
                <TD>{d.uploadedBy}</TD>
                <TD className="num">{fmtStamp(d.uploadedAt)}</TD>
                <TD className="num text-right">{d.sizeKb} KB</TD>
                <TD>
                  <div className="flex justify-end gap-1">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Open ${d.fileName}`}
                      onClick={() =>
                        toast.info(d.fileName, {
                          description: "Opened in a new tab (demo).",
                        })
                      }
                    >
                      <ExternalLink className="!size-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${d.fileName}`}
                      onClick={() => {
                        data.updatePractice(practice.id, {
                          documents: practice.documents.filter(
                            (x) => x.id !== d.id,
                          ),
                        });
                        toast.success("Document removed");
                      }}
                    >
                      <Trash2 className="!size-3.5" />
                    </Button>
                  </div>
                </TD>
              </TR>
            ))}
            {practice.documents.length === 0 && (
              <TR>
                <TD colSpan={5} className="py-10 text-center text-subtle">
                  No documents yet.
                </TD>
              </TR>
            )}
          </TBody>
        </Table>
      </section>
      <Section title="Upload documents">
        <FileDrop
          sampleName="Business_associate_agreement_signed.pdf"
          onFile={(f) => {
            data.updatePractice(practice.id, {
              documents: [
                ...practice.documents,
                {
                  id: uid("pdoc"),
                  kind: "referral",
                  fileName: f.name,
                  sizeKb: f.sizeKb,
                  uploadedAt: `${DEMO_TODAY}T09:30:00`,
                  uploadedBy: "You",
                },
              ],
            });
            toast.success("Document uploaded", { description: f.name });
          }}
        />
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function PricingTab({ practice }: { practice: Practice }) {
  const data = useData();
  const [editingCost, setEditingCost] = React.useState<string | null>(null);
  const [cost, setCost] = React.useState("");
  const [bundleOpen, setBundleOpen] = React.useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[12.5px] text-subtle">
          Click a cost to change it. Custom panel controls which tests this
          practice sees when ordering; default check pre-selects them.
        </p>
        <Button
          className="ml-auto"
          variant="outline-primary"
          onClick={() => setBundleOpen(true)}
        >
          <Layers className="!size-3.5" /> Bundle configuration
        </Button>
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>Panel</TH>
              <TH>CPT</TH>
              <TH>Cost</TH>
              <TH className="text-center">Custom panel</TH>
              <TH className="text-center">Default check</TH>
            </TR>
          </THead>
          <TBody>
            {practice.customPanel.map((c) => {
              const t = testCatalog.find((x) => x.id === c.testId)!;
              return (
                <TR key={c.testId}>
                  <TD className="font-medium text-primary">{t.name}</TD>
                  <TD className="num">{t.cpt}</TD>
                  <TD className="w-40">
                    {editingCost === c.testId ? (
                      <form
                        className="flex items-center gap-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const n = Math.round(parseFloat(cost) * 100);
                          if (!Number.isFinite(n) || n <= 0)
                            return toast.error("Enter a cost greater than $0");
                          data.updatePanelEntry(practice.id, c.testId, {
                            price: n,
                          });
                          setEditingCost(null);
                          toast.success("Cost updated", {
                            description: `${t.cpt} now ${formatCurrency(n)}`,
                          });
                        }}
                      >
                        <span className="text-subtle">$</span>
                        <Input
                          autoFocus
                          value={cost}
                          onChange={(e) =>
                            setCost(e.target.value.replace(/[^\d.]/g, ""))
                          }
                          onBlur={() => setEditingCost(null)}
                          className="h-7 w-24 num"
                          aria-label={`${t.cpt} cost`}
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="num underline decoration-dotted underline-offset-4 hover:text-primary"
                        onClick={() => {
                          setEditingCost(c.testId);
                          setCost((c.price / 100).toFixed(2));
                        }}
                      >
                        {formatCurrency(c.price)}
                      </button>
                    )}
                  </TD>
                  <TD className="text-center">
                    <input
                      type="checkbox"
                      aria-label={`${t.cpt} in custom panel`}
                      checked={c.inPanel}
                      onChange={(e) =>
                        data.updatePanelEntry(practice.id, c.testId, {
                          inPanel: e.target.checked,
                          defaultSelected:
                            e.target.checked && c.defaultSelected,
                        })
                      }
                      className="size-3.5 accent-[#d92d20]"
                    />
                  </TD>
                  <TD className="text-center">
                    <input
                      type="checkbox"
                      aria-label={`${t.cpt} selected by default`}
                      disabled={!c.inPanel}
                      checked={c.defaultSelected}
                      onChange={(e) =>
                        data.updatePanelEntry(practice.id, c.testId, {
                          defaultSelected: e.target.checked,
                        })
                      }
                      className="size-3.5 accent-[#d92d20] disabled:opacity-40"
                    />
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </section>
      <Section title="Bundles">
        {practice.bundles.length === 0 ? (
          <p className="text-[12.5px] text-subtle">
            No bundles. Use Bundle configuration to bill a combination of tests
            under one code.
          </p>
        ) : (
          <ul className="space-y-2 text-[12.5px]">
            {practice.bundles.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-hairline px-3 py-2"
              >
                <span>If</span>
                {b.whenCpts.map((c, i) => (
                  <React.Fragment key={c}>
                    {i > 0 && <span>&amp;</span>}
                    <span className="num rounded bg-slate-100 px-1.5 py-0.5 font-medium">
                      {c}
                    </span>
                  </React.Fragment>
                ))}
                <span>are performed, invoice as</span>
                <span className="num rounded bg-primary-soft px-1.5 py-0.5 font-medium text-primary">
                  {b.billAsCpt}
                </span>
                <span className="text-subtle">{b.name}</span>
                <span className="num ml-auto font-medium">
                  {formatCurrency(b.price)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <BundleDialog
        practice={practice}
        open={bundleOpen}
        onOpenChange={setBundleOpen}
      />
    </>
  );
}

function BundleDialog({
  practice,
  open,
  onOpenChange,
}: {
  practice: Practice;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const data = useData();
  const [picked, setPicked] = React.useState<string[]>(["92517", "92518"]);
  const [billAs, setBillAs] = React.useState("92519");
  const [name, setName] = React.useState(
    "Cervical/Ocular Vestibular Evoked Myogenic Potentials",
  );
  const [cost, setCost] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const errors = {
    picked: picked.length < 2 ? "Pick at least two tests." : null,
    billAs: !/^\d{5}$/.test(billAs) ? "Enter a 5-digit CPT code." : null,
    cost: !(parseFloat(cost) > 0) ? "Enter the bundle cost." : null,
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Bundle configuration"
        description="When every selected test is performed on the same order, the invoice uses the bundle code instead."
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setTried(true);
                if (Object.values(errors).some(Boolean)) return;
                data.addBundle(
                  practice.id,
                  picked,
                  billAs,
                  name,
                  Math.round(parseFloat(cost) * 100),
                );
                toast.success(`Set up bundle code ${billAs} success`);
                onOpenChange(false);
                setTried(false);
                setCost("");
              }}
            >
              Add bundle
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field
            label="If these tests are performed"
            error={tried ? errors.picked : null}
          >
            <div className="grid gap-1.5 sm:grid-cols-2">
              {testCatalog.map((t) => (
                <CheckRow
                  key={t.id}
                  label={
                    <span>
                      <span className="num font-medium">{t.cpt}</span> {t.code}
                    </span>
                  }
                  checked={picked.includes(t.cpt)}
                  onChange={(v) =>
                    setPicked(
                      v
                        ? [...picked, t.cpt]
                        : picked.filter((c) => c !== t.cpt),
                    )
                  }
                />
              ))}
            </div>
          </Field>
          <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
            <Field label="Invoice as CPT" error={tried ? errors.billAs : null}>
              <Input
                value={billAs}
                onChange={(e) =>
                  setBillAs(e.target.value.replace(/\D/g, "").slice(0, 5))
                }
                className="num"
                invalid={tried && !!errors.billAs}
              />
            </Field>
            <Field label="Description">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </div>
          <Field label="Cost" error={tried ? errors.cost : null}>
            <div className="relative w-40">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-subtle">
                $
              </span>
              <Input
                value={cost}
                onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ""))}
                className="num pl-6"
                placeholder="0.00"
                invalid={tried && !!errors.cost}
              />
            </div>
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------ */

function PatientsTab({ practice }: { practice: Practice }) {
  const data = useData();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<PatientDraft>(
    blankPatient(practice.id),
  );
  const [tried, setTried] = React.useState(false);

  const patients = data.patients.filter(
    (p) =>
      p.practiceId === practice.id &&
      (!q ||
        `${p.firstName} ${p.lastName}`.toLowerCase().includes(q.toLowerCase())),
  );
  const lastTested = (p: Patient) =>
    data.orders
      .filter((o) => o.patientId === p.id && o.results?.submittedAt)
      .map((o) => o.appointment?.date ?? "")
      .sort()
      .at(-1);
  const upcoming = (p: Patient) =>
    data.orders
      .filter(
        (o) =>
          o.patientId === p.id &&
          o.appointment &&
          o.appointment.date >= DEMO_TODAY &&
          !["cancelled", "no_show", "draft"].includes(o.status) &&
          !o.results?.submittedAt,
      )
      .map((o) => o.appointment!)
      .sort((a, b) => a.date.localeCompare(b.date))[0];

  const openNew = () => {
    setEditId(null);
    setDraft(blankPatient(practice.id, practice.locations[0]?.address.city));
    setTried(false);
    setOpen(true);
  };
  const save = () => {
    setTried(true);
    if (Object.values(patientErrors(draft)).some(Boolean)) return;
    if (editId) {
      data.updatePatient(editId, draft);
      toast.success("Patient updated");
    } else {
      data.addPatient(draft);
      toast.success("Patient added", {
        description: `${draft.firstName} ${draft.lastName}`,
      });
    }
    setOpen(false);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search patients"
          className="w-64"
        />
        <Button className="ml-auto" onClick={openNew}>
          <Plus /> Add patient
        </Button>
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>First name</TH>
              <TH>Last name</TH>
              <TH>Location</TH>
              <TH>Phone</TH>
              <TH>Last tested date</TH>
              <TH>Upcoming appt</TH>
              <TH className="w-10">Action</TH>
            </TR>
          </THead>
          <TBody>
            {patients.map((p) => {
              const up = upcoming(p);
              return (
                <TR key={p.id}>
                  <TD className="font-medium">{p.firstName}</TD>
                  <TD className="font-medium">{p.lastName}</TD>
                  <TD>{practice.locations[0]?.name}</TD>
                  <TD>
                    <MaskedField
                      value={p.phone}
                      kind="phone"
                      label="Patient phone"
                      entityId={p.id}
                    />
                  </TD>
                  <TD className="num">{fmtUS(lastTested(p))}</TD>
                  <TD className="num">
                    {up ? (
                      <span>
                        {fmtUS(up.date)}
                        <span className="block text-[11.5px] text-subtle">
                          {fmtTime(windowById(up.windowId)!.start)}
                        </span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </TD>
                  <TD>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Edit ${p.firstName} ${p.lastName}`}
                      onClick={() => {
                        const { id: _i, mrn: _m, ...rest } = p;
                        void _i;
                        void _m;
                        setDraft(rest);
                        setEditId(p.id);
                        setTried(false);
                        setOpen(true);
                      }}
                    >
                      <Pencil className="!size-3.5" />
                    </Button>
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={editId ? "Edit patient" : "Add patient"}
          className="max-w-2xl"
          footer={
            <>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={save}>{editId ? "Save" : "Add patient"}</Button>
            </>
          }
        >
          <PatientForm value={draft} onChange={setDraft} showErrors={tried} />
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ------------------------------------------------------------------------ */

function ProvidersTab({ practice }: { practice: Practice }) {
  const data = useData();
  const [open, setOpen] = React.useState(false);
  const [bulk, setBulk] = React.useState(false);
  const providers = data.providers.filter((p) => p.practiceId === practice.id);
  return (
    <>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => setBulk(true)}>
          <Upload className="!size-3.5" /> Bulk upload
        </Button>
        <Button onClick={() => setOpen(true)}>
          <Plus /> Add provider
        </Button>
      </div>
      <section className="rounded-md border border-hairline bg-surface">
        <Table>
          <THead>
            <TR>
              <TH>Name</TH>
              <TH>Email</TH>
              <TH>Phone</TH>
              <TH>Provider type</TH>
              <TH>NPI number</TH>
            </TR>
          </THead>
          <TBody>
            {providers.map((p) => (
              <TR key={p.id}>
                <TD className="font-medium">
                  {p.name}
                  <span className="block text-[11.5px] font-normal text-subtle">
                    {p.title}
                  </span>
                </TD>
                <TD>{p.email ?? "—"}</TD>
                <TD className="num">{p.phone ?? "—"}</TD>
                <TD>{p.providerType ?? "—"}</TD>
                <TD className="num">{p.npi}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </section>
      <ProviderDialog practice={practice} open={open} onOpenChange={setOpen} />
      <BulkUploadDialog what="providers" open={bulk} onOpenChange={setBulk} />
    </>
  );
}

/* ------------------------------------------------------------------------ */

function DailySummaryTab({ practice }: { practice: Practice }) {
  const data = useData();
  const orders = data.orders.filter((o) => o.practiceId === practice.id);
  const today = orders.filter((o) => o.appointment?.date === DEMO_TODAY);
  const awaitingIns = orders.filter((o) => o.status === "new");
  const finals = orders.filter((o) =>
    ["result_finalized", "delivered"].includes(o.status),
  );
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Who receives the daily summary">
        <p className="mb-3 text-[12.5px] text-subtle">
          Sent every weekday at 7:00 AM to the contacts switched on below.
        </p>
        <ul className="divide-y divide-hairline">
          {practice.contacts.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-3 py-2.5 text-[12.5px]"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.name}</p>
                <p className="text-subtle">{c.email}</p>
              </div>
              <Toggle
                checked={c.notify.dailySummary}
                label={`Daily summary for ${c.name}`}
                onChange={(v) => {
                  data.upsertContact(practice.id, {
                    ...c,
                    notify: { ...c.notify, dailySummary: v },
                  });
                  toast.success(v ? "Daily summary on" : "Daily summary off", {
                    description: c.name,
                  });
                }}
              />
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Today's summary preview">
        <div className="space-y-3 rounded-md border border-hairline bg-canvas p-4 text-[12.5px]">
          <p className="font-semibold">
            Diagone daily summary for {practice.name}
          </p>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Appointments today", today.length],
              ["Awaiting insurance", awaitingIns.length],
              ["Final reports ready", finals.length],
            ].map(([l, v]) => (
              <div key={l as string} className="rounded bg-surface p-2">
                <p className="num text-lg font-semibold">{v}</p>
                <p className="text-[11px] text-subtle">{l}</p>
              </div>
            ))}
          </div>
          <ul className="space-y-1">
            {today.map((o) => (
              <li key={o.id} className={cn("flex justify-between")}>
                <span>
                  {o.orderNumber} ·{" "}
                  {fmtTime(windowById(o.appointment!.windowId)!.start)}
                </span>
                <span className="text-subtle">{o.tests.length} test(s)</span>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function InviteDialog({
  practice,
  open,
  onOpenChange,
}: {
  practice: Practice;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [f, setF] = React.useState({
    first: "",
    last: "",
    email: "",
    role: "Practice Admin",
    title: "Practice manager",
  });
  const [tried, setTried] = React.useState(false);
  const errors = {
    first: !f.first.trim() ? "First name is required." : null,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)
      ? "Enter a valid email."
      : null,
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Send onboarding link"
        description={`The recipient sets a password and completes ${practice.name}'s setup.`}
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setTried(true);
                if (Object.values(errors).some(Boolean)) return;
                toast.success("Onboarding link sent", {
                  description: `${f.first} ${f.last} (${f.email}) as ${f.role}.`,
                });
                onOpenChange(false);
                setTried(false);
                setF({
                  first: "",
                  last: "",
                  email: "",
                  role: "Practice Admin",
                  title: "Practice manager",
                });
              }}
            >
              Send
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
          <Field label="Last name" optional>
            <Input
              value={f.last}
              onChange={(e) => setF({ ...f, last: e.target.value })}
            />
          </Field>
          <Field
            label="Email"
            className="sm:col-span-2"
            error={tried ? errors.email : null}
          >
            <Input
              value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })}
              invalid={tried && !!errors.email}
            />
          </Field>
          <Field label="Role">
            <Select
              value={f.role}
              onValueChange={(v) => setF({ ...f, role: v })}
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
          <Field label="Title">
            <Select
              value={f.title}
              onValueChange={(v) => setF({ ...f, title: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[
                  "Practice manager",
                  "Front desk lead",
                  "Scheduler",
                  "Medical assistant",
                  "Billing coordinator",
                ].map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
