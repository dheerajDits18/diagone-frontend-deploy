"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import { Check, Lock, Plus, X } from "lucide-react";
import { toast } from "sonner";
import type { Practice } from "@/types/domain";
import { useCatalog } from "@/context/Catalog";
import { Logo } from "@/components/layout/Logo";
import { Section } from "@/components/shared/Section";
import { Field, InfoRows } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  ContactDialog,
  LocationDialog,
  ProviderDialog,
  formatPhone,
  useSaving,
} from "./forms";
import { practiceApi } from "@/lib/practice-api";
import { practicePatch } from "@/lib/practice-edit";
import { PRACTICE_STATUS } from "./PracticesList";
import { cn } from "@/lib/utils";

const STEPS = ["Overview", "Locations", "Contacts", "Providers"] as const;

/** First-login setup for a practice admin: overview, locations, contacts, providers. */
export function Onboarding({ practice }: { practice: Practice }) {
  const catalog = useCatalog();
  const { saving, run } = useSaving();
  const put = (saved: Promise<Practice>) => saved.then(catalog.putPractice);
  const providers = catalog.providers.filter(
    (p) => p.practiceId === practice.id,
  );
  const [step, setStep] = React.useState(0);
  const [reached, setReached] = React.useState(0);
  const [info, setInfo] = React.useState({
    phone: practice.phone,
    fax: practice.fax,
    reportEmail: practice.reportEmail,
  });
  const [locOpen, setLocOpen] = React.useState(false);
  const [contactOpen, setContactOpen] = React.useState(false);
  const [provOpen, setProvOpen] = React.useState(false);
  const [done, setDone] = React.useState(false);

  const stepError = (): string | null => {
    if (step === 0) {
      if (info.phone.replace(/\D/g, "").length !== 10)
        return "Enter the office phone.";
      if (info.fax.replace(/\D/g, "").length !== 10)
        return "Enter the office fax.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.reportEmail))
        return "Enter the email where final reports go.";
    }
    if (step === 1 && practice.locations.length === 0)
      return "Add at least one location.";
    if (step === 2 && practice.contacts.length === 0)
      return "Add at least one contact.";
    if (step === 3 && providers.length === 0)
      return "Add at least one provider.";
    return null;
  };

  const next = async () => {
    const err = stepError();
    if (err) return toast.error(err);
    if (step === 0) {
      const patch = practicePatch(practice, { ...practice, ...info });
      if (
        Object.keys(patch).length &&
        !(await run(() => put(practiceApi.update(practice.id, patch))))
      )
        return;
    }
    if (step === STEPS.length - 1) return setDone(true);
    setStep(step + 1);
    setReached(Math.max(reached, step + 1));
  };

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line-soft bg-surface px-4">
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Close onboarding"
          onClick={() => navigateTo("office")}
        >
          <X />
        </Button>
        <span className="hidden sm:block">
          <Logo tone="brand" />
        </span>
        <div className="mx-auto text-center">
          <p className="text-[14px] font-semibold">Onboarding process</p>
          <p className="text-[11.5px] text-subtle">
            Step {step + 1}: {STEPS[step]}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={step === 0}
            onClick={() => setStep(step - 1)}
          >
            Previous
          </Button>
          <Button onClick={next} disabled={saving}>
            {saving
              ? "Saving…"
              : step === STEPS.length - 1
                ? "Completed"
                : "Next"}
          </Button>
        </div>
      </header>
      <div className="h-1 bg-hairline">
        <div
          className="h-1 bg-primary transition-all"
          style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
        />
      </div>
      <div className="flex flex-col gap-5 p-4 md:flex-row md:p-6">
        <nav
          className="flex shrink-0 gap-1 md:w-52 md:flex-col"
          aria-label="Onboarding steps"
        >
          {STEPS.map((s, i) => {
            const locked = i > reached;
            const complete = i < reached || (i === reached && i < step);
            return (
              <button
                key={s}
                type="button"
                disabled={locked}
                onClick={() => setStep(i)}
                className={cn(
                  "flex flex-1 items-center gap-2 rounded-ctl px-3 py-2.5 text-left text-[13px] transition md:flex-none",
                  i === step
                    ? "bg-primary-soft font-semibold text-primary-text"
                    : "text-subtle hover:text-ink",
                  locked && "cursor-not-allowed opacity-60",
                )}
              >
                <span
                  className={cn(
                    "grid size-5 place-items-center rounded-full text-[10px]",
                    complete
                      ? "bg-primary text-white"
                      : i === step
                        ? "bg-primary text-white ring-2 ring-primary/25"
                        : "border border-line-soft bg-surface-2 text-subtle",
                  )}
                >
                  {complete ? (
                    <Check className="size-3" />
                  ) : locked ? (
                    <Lock className="size-3" />
                  ) : (
                    i + 1
                  )}
                </span>
                {s}
              </button>
            );
          })}
        </nav>
        <main className="min-w-0 flex-1 space-y-4">
          {step === 0 && (
            <>
              <Section title="Practice information">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Name">
                    <Input value={practice.name} disabled />
                  </Field>
                  <Field label="Clinic specialty">
                    <Input value={practice.specialty} disabled />
                  </Field>
                  <Field label="Office phone">
                    <Input
                      value={info.phone}
                      onChange={(e) =>
                        setInfo({ ...info, phone: formatPhone(e.target.value) })
                      }
                    />
                  </Field>
                  <Field label="Office fax">
                    <Input
                      value={info.fax}
                      onChange={(e) =>
                        setInfo({ ...info, fax: formatPhone(e.target.value) })
                      }
                    />
                  </Field>
                  <Field
                    label="Report email"
                    className="sm:col-span-2"
                    hint="The address for final reports."
                  >
                    <Input
                      value={info.reportEmail}
                      onChange={(e) =>
                        setInfo({ ...info, reportEmail: e.target.value })
                      }
                    />
                  </Field>
                </div>
              </Section>
              <div className="grid gap-4 lg:grid-cols-2">
                <Section title="Custom panel">
                  <p className="mb-2 text-[12px] text-subtle">
                    The tests set up for your practice. Your testing company
                    changes them.
                  </p>
                  <ul className="space-y-1.5 text-[12.5px]">
                    {practice.customPanel.map((c) => {
                      const t = c.inPanel ? catalog.test(c.testId) : undefined;
                      return (
                        t && (
                          <li key={c.testId} className="flex gap-3">
                            <span className="num w-12 text-subtle">
                              {t.cpt}
                            </span>
                            {t.name}
                          </li>
                        )
                      );
                    })}
                  </ul>
                </Section>
                <Section title="Practice details">
                  <InfoRows
                    rows={[
                      [
                        "Status",
                        <Pill
                          key="s"
                          tone={PRACTICE_STATUS[practice.status].tone}
                        >
                          {PRACTICE_STATUS[practice.status].label}
                        </Pill>,
                      ],
                      [
                        "Billing type",
                        practice.billingType === "by_test"
                          ? "By test"
                          : "By patient",
                      ],
                    ]}
                  />
                </Section>
              </div>
            </>
          )}
          {step === 1 && (
            <StepTable
              title="Locations"
              actions={
                <Button onClick={() => setLocOpen(true)}>
                  <Plus /> Add location
                </Button>
              }
              head={["Name", "Address", "Phone", "Total users"]}
              rows={practice.locations.map((l) => [
                l.name,
                `${l.address.line1 ? l.address.line1 + ", " : ""}${l.address.city}, ${l.address.state} ${l.address.zip}`,
                practice.phone,
                String(
                  practice.contacts.filter((c) => c.locationId === l.id).length,
                ),
              ])}
            />
          )}
          {step === 2 && (
            <StepTable
              title="Contacts"
              actions={
                <>
                  <Button onClick={() => setContactOpen(true)}>
                    <Plus /> Add user
                  </Button>
                </>
              }
              head={["Username", "Email", "Location", "Status"]}
              rows={practice.contacts.map((c) => [
                c.name,
                c.email,
                practice.locations.find((l) => l.id === c.locationId)?.name ??
                  "All locations",
                c.status === "active" ? "Active" : "Inactive",
              ])}
            />
          )}
          {step === 3 && (
            <StepTable
              title="Providers"
              actions={
                <>
                  <Button onClick={() => setProvOpen(true)}>
                    <Plus /> Add provider
                  </Button>
                </>
              }
              head={[
                "Username",
                "Email",
                "Phone",
                "Provider type",
                "NPI number",
              ]}
              rows={providers.map((p) => [
                p.name,
                p.email ?? "—",
                p.phone ?? "—",
                p.providerType ?? "—",
                p.npi,
              ])}
            />
          )}
        </main>
      </div>
      <LocationDialog
        practice={practice}
        onSave={(l) => put(practiceApi.addLocation(practice.id, l))}
        open={locOpen}
        onOpenChange={setLocOpen}
      />
      <ContactDialog
        practice={practice}
        onSave={(c) => put(practiceApi.saveContact(practice.id, c))}
        open={contactOpen}
        onOpenChange={setContactOpen}
      />
      <ProviderDialog
        practice={practice}
        providers={providers}
        onSave={(p) => practiceApi.addProvider(p).then(catalog.putProvider)}
        open={provOpen}
        onOpenChange={setProvOpen}
      />
      <Dialog open={done} onOpenChange={setDone}>
        <DialogContent
          title="Complete setup"
          footer={<Button onClick={() => navigateTo("office")}>OK</Button>}
        >
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-ok-soft text-ok-text">
              <Check className="size-6" />
            </span>
            <p className="text-[14px] font-semibold">
              {practice.name}&apos;s details are saved
            </p>
            <p className="max-w-sm text-[12.5px] text-subtle">
              {practice.locations.length} location(s),{" "}
              {practice.contacts.length} contact(s) and {providers.length}{" "}
              provider(s) are set up. You can change them any time under Office.
              {practice.status === "onboarding" &&
                " Your testing company sets the practice to active."}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StepTable({
  title,
  actions,
  head,
  rows,
}: {
  title: string;
  actions: React.ReactNode;
  head: string[];
  rows: string[][];
}) {
  return (
    <section className="rounded-card border border-line-soft bg-surface shadow-card">
      <div className="flex flex-wrap items-center gap-2 px-5 py-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <div className="ml-auto flex gap-2">{actions}</div>
      </div>
      <Table>
        <THead>
          <TR>
            {head.map((h) => (
              <TH key={h}>{h}</TH>
            ))}
          </TR>
        </THead>
        <TBody>
          {rows.map((r, i) => (
            <TR key={i}>
              {r.map((c, j) => (
                <TD key={j} className={j === 0 ? "font-medium" : undefined}>
                  {c}
                </TD>
              ))}
            </TR>
          ))}
          {rows.length === 0 && (
            <TR>
              <TD
                colSpan={head.length}
                className="py-10 text-center text-subtle"
              >
                Nothing added yet.
              </TD>
            </TR>
          )}
        </TBody>
      </Table>
    </section>
  );
}
