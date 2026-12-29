"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Patient, Practice } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/Catalog";
import { FileDrop } from "@/components/shared/FileDrop";
import { SearchInput, Toggle } from "@/components/shared/Form";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { MaskedField } from "@/components/shared/MaskedField";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Banner, Section } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { RailTabs } from "@/components/ui/tabs";
import {
  PatientForm,
  blankPatient,
  patientErrors,
  type PatientDraft,
} from "@/features/orders/PatientForm";
import { fmtStampIn, fmtTime, fmtUS, todayISO } from "@/lib/dates";
import { todayIn } from "@/lib/deadlines";
import { MAX_FILE_MB, useOrders } from "@/lib/orders-api";
import { practiceApi, practiceDocumentUrl } from "@/lib/practice-api";
import {
  patientContactError,
  patientPatch,
  practicePatch,
} from "@/lib/practice-edit";
import { ProviderDialog, useSaving } from "./forms";
import { ContactsTab, LocationTab, OverviewTab } from "./PracticeDetail";

type OfficeTab =
  | "overview"
  | "contacts"
  | "patients"
  | "providers"
  | "location"
  | "documents"
  | "summary";

/** Loads the signed-in clinic user's own practice from the API, for Office and onboarding. */
export function OwnPractice({
  children,
}: {
  children: (practice: Practice) => React.ReactNode;
}) {
  const { def } = useAuth();
  const catalog = useCatalog();
  if (catalog.status === "error")
    return (
      <ErrorState
        message={catalog.error ?? "Your practice could not be loaded."}
        onRetry={catalog.reload}
      />
    );
  if (catalog.status !== "ready") return <LoadingState />;
  const practice = catalog.practice(def.persona.scopeId);
  if (!practice)
    return (
      <ErrorState message="Your account is not linked to a practice. Ask your administrator to link it." />
    );
  return children(practice);
}

/** A clinic's own practice (`practice:manage`). Everything here is loaded from and saved to the API. */
export function OfficePage({ practice }: { practice: Practice }) {
  const catalog = useCatalog();
  const [tab, setTab] = React.useState<OfficeTab>("overview");
  const put = (saved: Promise<Practice>) => saved.then(catalog.putPractice);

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
              value={tab}
              onChange={setTab}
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
            {tab === "overview" && (
              <OverviewTab
                practice={practice}
                mode="office"
                test={catalog.test}
                onSave={async (next) => {
                  const patch = practicePatch(practice, next);
                  if (Object.keys(patch).length)
                    await put(practiceApi.update(practice.id, patch));
                }}
              />
            )}
            {tab === "contacts" && (
              <ContactsTab
                practice={practice}
                onSave={(c) => put(practiceApi.saveContact(practice.id, c))}
              />
            )}
            {tab === "patients" && <PatientsTab practice={practice} />}
            {tab === "providers" && <ProvidersTab practice={practice} />}
            {tab === "location" && (
              <LocationTab
                practice={practice}
                onSave={(l) => put(practiceApi.addLocation(practice.id, l))}
              />
            )}
            {tab === "documents" && <DocumentsTab practice={practice} />}
            {tab === "summary" && <DailySummaryTab practice={practice} />}
          </div>
        </div>
      </PageBody>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function DocumentsTab({ practice }: { practice: Practice }) {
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

function PatientsTab({ practice }: { practice: Practice }) {
  const { can } = useAuth();
  const catalog = useCatalog();
  const { orders, status: ordersStatus, error: ordersError } = useOrders();
  const { saving, run } = useSaving();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Patient | null>(null);
  const [draft, setDraft] = React.useState<PatientDraft>(() =>
    blankPatient(practice.id),
  );
  const [tried, setTried] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  // Without these the API sends masked values, which must not go into a form.
  const mayEdit = can("phi:view_contact") && can("phi:reveal");

  const needle = q.trim().toLowerCase();
  const own = catalog.patients.filter((p) => p.practiceId === practice.id);
  const patients = own.filter((p) =>
    `${p.firstName} ${p.lastName}`.toLowerCase().includes(needle),
  );

  const visits = (p: Patient) => {
    const mine = orders.filter((o) => o.patientId === p.id && o.appointment);
    const tested = mine
      .filter((o) => o.results?.submittedAt)
      .map((o) => o.appointment!.date)
      .sort()
      .at(-1);
    const next = mine
      .filter((o) => {
        const zone = catalog.location(o.diagoneLocationId)?.timeZone;
        return (
          !o.results?.submittedAt &&
          !["cancelled", "no_show", "draft"].includes(o.status) &&
          o.appointment!.date >= (zone ? todayIn(zone) : todayISO())
        );
      })
      .map((o) => o.appointment!)
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    return { tested, next };
  };

  const show = (patient: Patient | null) => {
    if (patient) {
      const { id: _id, mrn: _mrn, ...rest } = patient;
      void _id;
      void _mrn;
      setDraft(rest);
    } else {
      const home = practice.locations[0]?.address;
      const blank = blankPatient(practice.id, home?.city);
      setDraft({
        ...blank,
        address: {
          ...blank.address,
          state: home?.state ?? blank.address.state,
        },
      });
    }
    setEditing(patient);
    setTried(false);
    setProblem(null);
    setOpen(true);
  };

  const save = async () => {
    setTried(true);
    if (Object.values(patientErrors(draft)).some(Boolean)) return;
    const next = {
      ...draft,
      firstName: draft.firstName.trim(),
      lastName: draft.lastName.trim(),
      email: draft.email.trim(),
    };
    const patch = editing ? patientPatch(editing, next) : next;
    const name = `${next.firstName} ${next.lastName}`;
    const exists =
      !editing &&
      own.some(
        (p) =>
          `${p.firstName} ${p.lastName}`.toLowerCase() === name.toLowerCase() &&
          p.dob === next.dob,
      );
    const wrong = exists
      ? "This patient is already in your list."
      : patientContactError(patch);
    setProblem(wrong);
    if (wrong) return;
    if (Object.keys(patch).length) {
      const saved = await run(async () =>
        catalog.addPatient(
          editing
            ? await practiceApi.updatePatient(editing.id, patch)
            : await practiceApi.addPatient(next),
        ),
      );
      if (!saved) return;
    }
    toast.success(editing ? "Patient updated" : "Patient added", {
      description: name,
    });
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
        {can("order:create") && (
          <Button className="ml-auto" onClick={() => show(null)}>
            <Plus /> Add patient
          </Button>
        )}
      </div>
      {ordersError && (
        <Banner tone="warning" title="Visit dates could not be loaded">
          {ordersError}
        </Banner>
      )}
      <section className="overflow-hidden rounded-card border border-line-soft bg-surface shadow-card">
        <Table>
          <THead>
            <TR>
              <TH>First name</TH>
              <TH>Last name</TH>
              <TH>Phone</TH>
              <TH>Last tested date</TH>
              <TH>Upcoming appt</TH>
              {mayEdit && <TH className="w-10">Action</TH>}
            </TR>
          </THead>
          <TBody>
            {patients.map((p) => {
              const { tested, next } = visits(p);
              const start = catalog.window(next?.windowId)?.start;
              const unknown =
                ordersStatus === "ready"
                  ? "—"
                  : ordersStatus === "error"
                    ? "Not loaded"
                    : "Loading…";
              return (
                <TR key={p.id}>
                  <TD className="font-medium">{p.firstName}</TD>
                  <TD className="font-medium">{p.lastName}</TD>
                  <TD>
                    <MaskedField
                      value={p.phone}
                      kind="phone"
                      label="Patient phone"
                      entityId={p.id}
                    />
                  </TD>
                  <TD className="num">{tested ? fmtUS(tested) : unknown}</TD>
                  <TD className="num">
                    {next ? (
                      <>
                        {fmtUS(next.date)}
                        {start && (
                          <span className="block text-[11.5px] text-subtle">
                            {fmtTime(start)}
                          </span>
                        )}
                      </>
                    ) : (
                      unknown
                    )}
                  </TD>
                  {mayEdit && (
                    <TD>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Edit ${p.firstName} ${p.lastName}`}
                        onClick={() => show(p)}
                      >
                        <Pencil className="!size-3.5" />
                      </Button>
                    </TD>
                  )}
                </TR>
              );
            })}
            {patients.length === 0 && (
              <TR>
                <TD
                  colSpan={mayEdit ? 6 : 5}
                  className="py-10 text-center text-subtle"
                >
                  {needle ? `No patient matches “${q}”.` : "No patients yet."}
                </TD>
              </TR>
            )}
          </TBody>
        </Table>
      </section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={editing ? "Edit patient" : "Add patient"}
          footer={
            <>
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button onClick={save} disabled={saving}>
                {saving ? "Saving…" : editing ? "Save" : "Add patient"}
              </Button>
            </>
          }
        >
          {problem && (
            <div className="mb-3">
              <Banner tone="danger" title="The patient was not saved">
                {problem}
              </Banner>
            </div>
          )}
          <PatientForm value={draft} onChange={setDraft} showErrors={tried} />
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ------------------------------------------------------------------------ */

function ProvidersTab({ practice }: { practice: Practice }) {
  const catalog = useCatalog();
  const [open, setOpen] = React.useState(false);
  const providers = catalog.providers.filter(
    (p) => p.practiceId === practice.id,
  );
  return (
    <>
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus /> Add provider
        </Button>
      </div>
      <section className="overflow-hidden rounded-card border border-line-soft bg-surface shadow-card">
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
            {providers.length === 0 && (
              <TR>
                <TD colSpan={5} className="py-10 text-center text-subtle">
                  No providers yet.
                </TD>
              </TR>
            )}
          </TBody>
        </Table>
      </section>
      <ProviderDialog
        practice={practice}
        providers={providers}
        onSave={(p) => practiceApi.addProvider(p).then(catalog.putProvider)}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

/* ------------------------------------------------------------------------ */

function DailySummaryTab({ practice }: { practice: Practice }) {
  const catalog = useCatalog();
  const { orders, status, error, reload } = useOrders();
  const { saving, run } = useSaving();
  const own = orders.filter((o) => o.practiceId === practice.id);
  const today = own.filter((o) => {
    const zone = catalog.location(o.diagoneLocationId)?.timeZone;
    return (
      !["cancelled", "no_show", "draft"].includes(o.status) &&
      o.appointment?.date === (zone ? todayIn(zone) : todayISO())
    );
  });
  const figures: [string, number][] = [
    ["Appointments today", today.length],
    ["Awaiting insurance", own.filter((o) => o.status === "new").length],
    [
      "Final reports ready",
      own.filter((o) => ["result_finalized", "delivered"].includes(o.status))
        .length,
    ],
  ];
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Who should receive the daily summary">
        <p className="mb-3 text-[12.5px] text-subtle">
          Your choice is saved, but the summary is not being emailed yet.
        </p>
        {practice.contacts.length === 0 && (
          <p className="text-[12.5px] text-subtle">
            Add contacts first, on the Contacts tab.
          </p>
        )}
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
                disabled={saving}
                label={`Daily summary for ${c.name}`}
                onChange={(v) =>
                  void run(async () =>
                    catalog.putPractice(
                      await practiceApi.saveContact(practice.id, {
                        ...c,
                        notify: { ...c.notify, dailySummary: v },
                      }),
                    ),
                  )
                }
              />
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Today's summary preview">
        {status === "error" ? (
          <ErrorState
            message={error ?? "The orders could not be loaded."}
            onRetry={reload}
          />
        ) : status !== "ready" ? (
          <p className="text-[12.5px] text-subtle">Loading…</p>
        ) : (
          <div className="space-y-3 rounded-ctl border border-line-soft bg-surface-2 p-4 text-[12.5px]">
            <p className="font-semibold">Daily summary for {practice.name}</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              {figures.map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-ctl-sm border border-line-soft bg-surface p-2"
                >
                  <p className="num text-lg font-semibold">{value}</p>
                  <p className="text-[11px] text-subtle">{label}</p>
                </div>
              ))}
            </div>
            <ul className="space-y-1">
              {today.map((o) => {
                const start = catalog.window(o.appointment!.windowId)?.start;
                return (
                  <li key={o.id} className="flex justify-between">
                    <span>
                      {o.orderNumber}
                      {start && ` · ${fmtTime(start)}`}
                    </span>
                    <span className="text-subtle">
                      {o.tests.length} test(s)
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Section>
    </div>
  );
}
