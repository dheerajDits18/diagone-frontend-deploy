"use client";
import { navigateTo } from "@/context/Router";


import * as React from "react";
import { Check, Lock, Plus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { Logo } from "@/components/layout/Logo";
import { Section } from "@/components/shared/Section";
import { Field, InfoRows } from "@/components/shared/Form";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { BulkUploadDialog, ContactDialog, LocationDialog, ProviderDialog, formatPhone } from "./forms";
import { testCatalog } from "@/mockData";
import { cn } from "@/lib/utils";

const STEPS = ["Overview", "Locations", "Contacts", "Providers"] as const;

/** First-login setup for a practice admin: overview, locations, contacts, providers. */
export function Onboarding() {
  const { def } = useAuth();
  const data = useData();
  const practice = data.practices.find((p) => p.id === def.persona.scopeId)!;
  const providers = data.providers.filter((p) => p.practiceId === practice.id);
  const [step, setStep] = React.useState(0);
  const [reached, setReached] = React.useState(0);
  const [info, setInfo] = React.useState({ phone: practice.phone, fax: practice.fax, reportEmail: practice.reportEmail });
  const [locOpen, setLocOpen] = React.useState(false);
  const [contactOpen, setContactOpen] = React.useState(false);
  const [provOpen, setProvOpen] = React.useState(false);
  const [bulk, setBulk] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const stepError = (): string | null => {
    if (step === 0) {
      if (info.phone.replace(/\D/g, "").length !== 10) return "Enter the office phone.";
      if (info.fax.replace(/\D/g, "").length !== 10) return "Enter the office fax so final reports can be faxed.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.reportEmail)) return "Enter the email where final reports go.";
    }
    if (step === 1 && practice.locations.length === 0) return "Add at least one location.";
    if (step === 2 && practice.contacts.length === 0) return "Add at least one contact.";
    if (step === 3 && providers.length === 0) return "Add at least one provider.";
    return null;
  };

  const next = () => {
    const err = stepError();
    if (err) return toast.error(err);
    if (step === 0) data.updatePractice(practice.id, info);
    if (step === STEPS.length - 1) return setDone(true);
    setStep(step + 1);
    setReached(Math.max(reached, step + 1));
  };

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-hairline bg-surface px-4">
        <Button size="icon-sm" variant="ghost" aria-label="Close onboarding" onClick={() => (navigateTo("office"))}>
          <X />
        </Button>
        <span className="hidden sm:block"><Logo tone="brand" /></span>
        <div className="mx-auto text-center">
          <p className="text-[14px] font-semibold">Onboarding process</p>
          <p className="text-[11.5px] text-subtle">
            Step {step + 1}: {STEPS[step]}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>
            Previous
          </Button>
          <Button onClick={next}>{step === STEPS.length - 1 ? "Completed" : "Next"}</Button>
        </div>
      </header>
      <div className="h-1 bg-hairline">
        <div className="h-1 bg-primary transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-5 p-4 md:flex-row md:p-6">
        <nav className="flex shrink-0 gap-1 md:w-52 md:flex-col" aria-label="Onboarding steps">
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
                  "flex flex-1 items-center gap-2 rounded-md px-3 py-2.5 text-left text-[13px] transition md:flex-none",
                  i === step ? "bg-surface font-semibold text-accent shadow-xs ring-1 ring-hairline" : "text-subtle hover:text-ink",
                  locked && "cursor-not-allowed opacity-60",
                )}
              >
                <span className={cn("grid size-5 place-items-center rounded-full text-[10px]", complete ? "bg-emerald-500 text-white" : i === step ? "bg-accent text-white" : "bg-slate-200 text-subtle")}>
                  {complete ? <Check className="size-3" /> : locked ? <Lock className="size-3" /> : i + 1}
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
                    <Input value={info.phone} onChange={(e) => setInfo({ ...info, phone: formatPhone(e.target.value) })} />
                  </Field>
                  <Field label="Office fax">
                    <Input value={info.fax} onChange={(e) => setInfo({ ...info, fax: formatPhone(e.target.value) })} />
                  </Field>
                  <Field label="Report email" className="sm:col-span-2" hint="Final reports are emailed here.">
                    <Input value={info.reportEmail} onChange={(e) => setInfo({ ...info, reportEmail: e.target.value })} />
                  </Field>
                </div>
              </Section>
              <div className="grid gap-4 lg:grid-cols-2">
                <Section title="Custom panel">
                  <p className="mb-2 text-[12px] text-subtle">Tests Diagone set up for your practice. Contact Diagone to change them.</p>
                  <ul className="space-y-1.5 text-[12.5px]">
                    {practice.customPanel
                      .filter((c) => c.inPanel)
                      .map((c) => {
                        const t = testCatalog.find((x) => x.id === c.testId)!;
                        return (
                          <li key={c.testId} className="flex gap-3">
                            <span className="num w-12 text-subtle">{t.cpt}</span>
                            {t.name}
                          </li>
                        );
                      })}
                  </ul>
                </Section>
                <Section title="Practice details">
                  <InfoRows
                    rows={[
                      ["Status", <Pill key="s" tone={practice.status === "active" ? "blue" : "amber"}>{practice.status === "active" ? "Active" : "Onboarding"}</Pill>],
                      ["Requires TFA", practice.requiresTwoFactor ? "Yes" : "No"],
                      ["Billing type", practice.billingType === "by_test" ? "By test" : "By patient"],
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
              rows={practice.locations.map((l) => [l.name, `${l.address.line1 ? l.address.line1 + ", " : ""}${l.address.city}, ${l.address.state} ${l.address.zip}`, practice.phone, String(practice.contacts.filter((c) => c.locationId === l.id).length)])}
            />
          )}
          {step === 2 && (
            <StepTable
              title="Contacts"
              actions={
                <>
                  <Button variant="outline" onClick={() => setBulk("contacts")}>
                    <Upload className="!size-3.5" /> Bulk upload
                  </Button>
                  <Button onClick={() => setContactOpen(true)}>
                    <Plus /> Add user
                  </Button>
                </>
              }
              head={["Username", "Email", "Location", "Status"]}
              rows={practice.contacts.map((c) => [c.name, c.email, practice.locations.find((l) => l.id === c.locationId)?.name ?? "All locations", c.status === "active" ? "Active" : "Inactive"])}
            />
          )}
          {step === 3 && (
            <StepTable
              title="Providers"
              actions={
                <>
                  <Button variant="outline" onClick={() => setBulk("providers")}>
                    <Upload className="!size-3.5" /> Bulk upload
                  </Button>
                  <Button onClick={() => setProvOpen(true)}>
                    <Plus /> Add provider
                  </Button>
                </>
              }
              head={["Username", "Email", "Phone", "Provider type", "NPI number"]}
              rows={providers.map((p) => [p.name, p.email ?? "—", p.phone ?? "—", p.providerType ?? "—", p.npi])}
            />
          )}
        </main>
      </div>
      <LocationDialog practice={practice} open={locOpen} onOpenChange={setLocOpen} />
      <ContactDialog practice={practice} open={contactOpen} onOpenChange={setContactOpen} />
      <ProviderDialog practice={practice} open={provOpen} onOpenChange={setProvOpen} />
      <BulkUploadDialog what={bulk ?? "contacts"} open={!!bulk} onOpenChange={(v) => !v && setBulk(null)} />
      <Dialog open={done} onOpenChange={setDone}>
        <DialogContent
          title="Complete setup"
          footer={
            <Button
              onClick={() => {
                if (practice.status === "onboarding") data.updatePractice(practice.id, { status: "active" });
                toast.success("Setup complete", { description: "Your team can now place orders." });
                navigateTo("office");
              }}
            >
              OK
            </Button>
          }
        >
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <Check className="size-6" />
            </span>
            <p className="text-[14px] font-semibold">{practice.name} is ready</p>
            <p className="max-w-sm text-[12.5px] text-subtle">
              {practice.locations.length} location(s), {practice.contacts.length} contact(s) and {providers.length} provider(s) are set up. You can change them any time under Office.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StepTable({ title, actions, head, rows }: { title: string; actions: React.ReactNode; head: string[]; rows: string[][] }) {
  return (
    <section className="rounded-md border border-hairline bg-surface">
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
              <TD colSpan={head.length} className="py-10 text-center text-subtle">
                Nothing added yet.
              </TD>
            </TR>
          )}
        </TBody>
      </Table>
    </section>
  );
}
