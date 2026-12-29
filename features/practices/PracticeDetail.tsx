"use client";

import * as React from "react";
import { ExternalLink, Layers, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type {
  Practice,
  PracticeContact,
  PracticeLocation,
  TestType,
} from "@/types/domain";
import { useCatalog } from "@/context/Catalog";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Section } from "@/components/shared/Section";
import {
  CheckRow,
  Field,
  InfoRows,
  RadioGroup,
  SearchInput,
} from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { FileDrop } from "@/components/shared/FileDrop";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { LineTabs } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  ContactDialog,
  LocationDialog,
  NOTIFY_LABELS,
  formatPhone,
  useSaving,
} from "./forms";
import { PRACTICE_STATUS, SPECIALTIES } from "./PracticesList";
import { MAX_FILE_MB } from "@/lib/orders-api";
import { practiceApi, practiceDocumentUrl } from "@/lib/practice-api";
import { addressError, practicePatch } from "@/lib/practice-edit";
import { fmtStampIn, fmtTime } from "@/lib/dates";
import { formatCurrency } from "@/lib/utils";

type AdminTab = "overview" | "contacts" | "location" | "documents" | "pricing";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Loads one of the company's practices from the API for the `practice-<id>` screen. */
export function CompanyPractice({ id }: { id: string }) {
  const catalog = useCatalog();
  if (catalog.status === "error")
    return (
      <ErrorState
        message={catalog.error ?? "The practice could not be loaded."}
        onRetry={catalog.reload}
      />
    );
  if (catalog.status !== "ready") return <LoadingState />;
  const practice = catalog.practice(id);
  if (!practice)
    return (
      <ErrorState message="This practice was not found. It may belong to another company or have been removed." />
    );
  return <PracticeDetail key={practice.id} practice={practice} />;
}

/** The company's view of a practice (`practice:admin`). Everything here is loaded from and saved to the API. */
export function PracticeDetail({ practice }: { practice: Practice }) {
  const catalog = useCatalog();
  const [adminTab, setAdminTab] = React.useState<AdminTab>("overview");
  const put = (saved: Promise<Practice>) => saved.then(catalog.putPractice);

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
          <OverviewTab
            practice={practice}
            mode="admin"
            test={catalog.test}
            onSave={async (next) => {
              const patch = practicePatch(practice, next, true);
              if (Object.keys(patch).length)
                await put(practiceApi.update(practice.id, patch));
            }}
          />
        )}
        {adminTab === "contacts" && (
          <ContactsTab
            practice={practice}
            onSave={(c) => put(practiceApi.saveContact(practice.id, c))}
          />
        )}
        {adminTab === "location" && (
          <LocationTab
            practice={practice}
            onSave={(l) => put(practiceApi.addLocation(practice.id, l))}
          />
        )}
        {adminTab === "documents" && <DocumentsTab practice={practice} />}
        {adminTab === "pricing" && <PricingTab practice={practice} />}
      </PageBody>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

/** Status, billing and two-factor belong to the company, so a clinic (`office`) cannot change them. */
export function OverviewTab({
  practice,
  mode,
  test,
  onSave,
}: {
  practice: Practice;
  mode: "admin" | "office";
  test: (id: string) => Pick<TestType, "cpt" | "name"> | undefined;
  onSave: (next: Practice) => Promise<unknown>;
}) {
  const { saving, run } = useSaving();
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
    website:
      f.website && !/^https?:\/\/\S+\.\S+$/i.test(f.website.trim())
        ? "Start the address with https://"
        : null,
    address: addressError(f.billingAddress),
    hours:
      f.workingHours.start >= f.workingHours.end
        ? "Closing time must be after opening time."
        : null,
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  const panel = practice.customPanel.flatMap((c) => {
    const t = c.inPanel ? test(c.testId) : undefined;
    return t ? [{ testId: c.testId, cpt: t.cpt, name: t.name }] : [];
  });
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
                /^https?:\/\//i.test(practice.website ?? "") ? (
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
                  practice.website || "—"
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
                // Nothing enforces this yet, so a clinic is not told that it is on.
                ...(mode === "admin"
                  ? ([
                      [
                        "Two-factor sign-in",
                        practice.requiresTwoFactor ? "Required" : "Optional",
                      ],
                    ] as [string, React.ReactNode][])
                  : []),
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
              {panel.map((t) => (
                <li key={t.testId} className="flex gap-3">
                  <span className="num w-12 shrink-0 font-medium text-subtle">
                    {t.cpt}
                  </span>
                  <span>{t.name}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    );
  }

  return (
    <section className="rounded-card border border-line-soft bg-surface shadow-card">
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
                {[...new Set([...SPECIALTIES, f.specialty])].map((s) => (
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
            hint="The address for final reports."
          >
            <Input
              value={f.reportEmail}
              onChange={(e) => setF({ ...f, reportEmail: e.target.value })}
              invalid={!!E("reportEmail")}
            />
          </Field>
          <Field label="Web address" optional error={E("website")}>
            <Input
              value={f.website ?? ""}
              onChange={(e) => setF({ ...f, website: e.target.value })}
              invalid={!!E("website")}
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
          <Field label="Billing address" optional error={E("address")}>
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
            {mode === "admin" && (
              <CheckRow
                label="Require two-factor sign-in for this practice"
                checked={f.requiresTwoFactor}
                onChange={(v) => setF({ ...f, requiresTwoFactor: v })}
              />
            )}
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
          disabled={saving}
          onClick={() => {
            setEditing(false);
            setTried(false);
          }}
        >
          Cancel
        </Button>
        <Button
          disabled={saving}
          onClick={async () => {
            setTried(true);
            if (Object.values(errors).some(Boolean))
              return toast.error("Please fix the highlighted fields");
            if (!(await run(() => onSave(f)))) return;
            setEditing(false);
            setTried(false);
            toast.success("Practice saved", { description: f.name });
          }}
        >
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */

export function ContactsTab({
  practice,
  onSave,
}: {
  practice: Practice;
  onSave: (contact: PracticeContact) => Promise<unknown>;
}) {
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<PracticeContact | undefined>();
  const [open, setOpen] = React.useState(false);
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
        <Button
          className="ml-auto"
          onClick={() => {
            setEditing(undefined);
            setOpen(true);
          }}
        >
          <Plus /> Add user
        </Button>
      </div>
      <section className="rounded-card border border-line-soft bg-surface shadow-card">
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
              <TR key={c.id} className="hover:bg-surface-2">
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
        onSave={onSave}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

/* ------------------------------------------------------------------------ */

export function LocationTab({
  practice,
  onSave,
}: {
  practice: Practice;
  onSave: (location: Omit<PracticeLocation, "id">) => Promise<unknown>;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus /> Add location
        </Button>
      </div>
      <section className="rounded-card border border-line-soft bg-surface shadow-card">
        <Table>
          <THead>
            <TR>
              <TH>Name</TH>
              <TH>Address</TH>
              <TH>Phone</TH>
              <TH>Total users</TH>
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
              </TR>
            ))}
          </TBody>
        </Table>
      </section>
      <LocationDialog
        practice={practice}
        onSave={onSave}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

/* ------------------------------------------------------------------------ */

/** A practice's documents, for the company's view and the clinic's own (Office). */
export function DocumentsTab({ practice }: { practice: Practice }) {
  const catalog = useCatalog();
  const { saving, run } = useSaving();
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="overflow-hidden rounded-card border border-line-soft bg-surface shadow-card">
        <Table>
          <THead>
            <TR>
              <TH>File name</TH>
              <TH>Uploaded by</TH>
              <TH>Uploaded</TH>
              <TH className="text-right">Size</TH>
              <TH className="w-10" />
            </TR>
          </THead>
          <TBody>
            {practice.documents.map((d) => (
              <TR key={d.id}>
                <TD className="font-medium">{d.fileName}</TD>
                <TD>{d.uploadedBy}</TD>
                <TD className="num">{fmtStampIn(d.uploadedAt)}</TD>
                <TD className="num text-right">{d.sizeKb} KB</TD>
                <TD>
                  <Button size="icon-sm" variant="ghost" asChild>
                    <a
                      href={practiceDocumentUrl(practice.id, d.id)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Download ${d.fileName}`}
                    >
                      <ExternalLink className="!size-3.5" />
                    </a>
                  </Button>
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
          accept="application/pdf,image/png,image/jpeg"
          formats="PDF, PNG or JPEG"
          maxMb={MAX_FILE_MB}
          disabled={saving}
          onFile={async (f, raw) => {
            if (!raw) return;
            const saved = await run(async () =>
              catalog.putPractice(
                await practiceApi.addDocument(practice.id, raw),
              ),
            );
            if (saved)
              toast.success("Document uploaded", { description: f.name });
          }}
        />
        {saving && (
          <p className="mt-2 text-[12px] text-subtle" role="status">
            Uploading…
          </p>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function PricingTab({ practice }: { practice: Practice }) {
  const catalog = useCatalog();
  const { saving, run } = useSaving();
  const [editingCost, setEditingCost] = React.useState<string | null>(null);
  const [cost, setCost] = React.useState("");
  const [bundleOpen, setBundleOpen] = React.useState(false);
  const save = (
    testId: string,
    patch: Parameters<typeof practiceApi.updatePanel>[2],
  ) =>
    run(async () =>
      catalog.putPractice(
        await practiceApi.updatePanel(practice.id, testId, patch),
      ),
    );
  // A test the company has since switched off is left out of the reference list.
  const rows = practice.customPanel.flatMap((c) => {
    const t = catalog.test(c.testId);
    return t ? [{ ...c, test: t }] : [];
  });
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
      <section className="rounded-card border border-line-soft bg-surface shadow-card">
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
            {rows.map(({ test: t, ...c }) => (
              <TR key={c.testId}>
                <TD className="font-medium text-primary">{t.name}</TD>
                <TD className="num">{t.cpt}</TD>
                <TD className="w-40">
                  {editingCost === c.testId ? (
                    <form
                      className="flex items-center gap-1"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const n = Math.round(parseFloat(cost) * 100);
                        if (!Number.isFinite(n) || n <= 0)
                          return toast.error("Enter a cost greater than $0");
                        if (!(await save(c.testId, { price: n }))) return;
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
                        disabled={saving}
                        onChange={(e) =>
                          setCost(e.target.value.replace(/[^\d.]/g, ""))
                        }
                        onBlur={() => !saving && setEditingCost(null)}
                        className="h-7 w-24 num"
                        aria-label={`${t.cpt} cost`}
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      className="num underline decoration-dotted underline-offset-4 hover:text-primary disabled:opacity-60"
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
                    disabled={saving}
                    onChange={(e) =>
                      void save(c.testId, {
                        inPanel: e.target.checked,
                        defaultSelected: e.target.checked && c.defaultSelected,
                      })
                    }
                    className="size-3.5 accent-primary disabled:opacity-40"
                  />
                </TD>
                <TD className="text-center">
                  <input
                    type="checkbox"
                    aria-label={`${t.cpt} selected by default`}
                    disabled={!c.inPanel || saving}
                    checked={c.defaultSelected}
                    onChange={(e) =>
                      void save(c.testId, {
                        defaultSelected: e.target.checked,
                      })
                    }
                    className="size-3.5 accent-primary disabled:opacity-40"
                  />
                </TD>
              </TR>
            ))}
            {rows.length === 0 && (
              <TR>
                <TD colSpan={5} className="py-10 text-center text-subtle">
                  No tests are priced for this practice yet.
                </TD>
              </TR>
            )}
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
                    <span className="num rounded bg-surface-2 px-1.5 py-0.5 font-medium">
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
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={saving}
                  aria-label={`Remove bundle ${b.billAsCpt}`}
                  onClick={async () => {
                    const removed = await run(async () =>
                      catalog.putPractice(
                        await practiceApi.removeBundle(practice.id, b.id),
                      ),
                    );
                    if (removed) toast.success("Bundle removed");
                  }}
                >
                  <Trash2 className="!size-3.5" />
                </Button>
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
  const catalog = useCatalog();
  const { saving, run } = useSaving();
  const tests = catalog.reference?.testCatalog ?? [];
  const [picked, setPicked] = React.useState<string[]>([]);
  const [billAs, setBillAs] = React.useState("");
  const [name, setName] = React.useState("");
  const [cost, setCost] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const errors = {
    picked: picked.length < 2 ? "Pick at least two tests." : null,
    billAs: !/^\d{5}$/.test(billAs) ? "Enter a 5-digit CPT code." : null,
    name: !name.trim() ? "Enter a description." : null,
    cost: !(parseFloat(cost) > 0) ? "Enter the bundle cost." : null,
  };
  const close = (v: boolean) => {
    if (saving) return;
    onOpenChange(v);
    if (!v) {
      setPicked([]);
      setBillAs("");
      setName("");
      setCost("");
      setTried(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        title="Bundle configuration"
        description="When every selected test is performed on the same order, the invoice uses the bundle code instead."
        footer={
          <>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => close(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={saving}
              onClick={async () => {
                setTried(true);
                if (Object.values(errors).some(Boolean)) return;
                const added = await run(async () =>
                  catalog.putPractice(
                    await practiceApi.addBundle(practice.id, {
                      whenCpts: picked,
                      billAsCpt: billAs,
                      name: name.trim(),
                      price: Math.round(parseFloat(cost) * 100),
                    }),
                  ),
                );
                if (!added) return;
                toast.success(`Bundle code ${billAs} set up`);
                onOpenChange(false);
                setPicked([]);
                setBillAs("");
                setName("");
                setCost("");
                setTried(false);
              }}
            >
              {saving ? "Saving…" : "Add bundle"}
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
              {[...new Map(tests.map((t) => [t.cpt, t])).values()].map((t) => (
                <CheckRow
                  key={t.cpt}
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
                placeholder="92519"
                invalid={tried && !!errors.billAs}
              />
            </Field>
            <Field label="Description" error={tried ? errors.name : null}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                invalid={tried && !!errors.name}
              />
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
