"use client";
import { navigateTo } from "@/context/Router";


import * as React from "react";
import { Building2, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Practice } from "@/types/domain";
import { useData } from "@/context/DataStore";
import { PageHeader, PageBody } from "@/components/shared/PageHeader";
import { Field, FilterSelect, SearchInput } from "@/components/shared/Form";
import { Pagination, usePaged } from "@/components/shared/Pagination";
import { Pill } from "@/components/shared/StatusPill";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatPhone } from "./forms";
import { testCatalog } from "@/mockData";
import { uid } from "@/lib/utils";

export const SPECIALTIES = ["ENT", "AUD", "Neuro", "Primary care"];
export const PRACTICE_STATUS: Record<Practice["status"], { label: string; tone: "blue" | "neutral" | "amber" }> = {
  active: { label: "Active", tone: "blue" },
  inactive: { label: "Inactive", tone: "neutral" },
  onboarding: { label: "Onboarding", tone: "amber" },
};

export function PracticesList() {
  const data = useData();
  const [q, setQ] = React.useState("");
  const [specialty, setSpecialty] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [adding, setAdding] = React.useState(false);

  const rows = data.practices.filter(
    (p) =>
      (specialty === "all" || p.specialty === specialty) &&
      (status === "all" || p.status === status) &&
      (!q || p.name.toLowerCase().includes(q.toLowerCase()) || p.phone.includes(q)),
  );
  const paged = usePaged(rows, 10);

  return (
    <div>
      <PageHeader
        title="Practices"
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add practice
          </Button>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="Search practices" className="w-64" />
          <FilterSelect label="Specialty" value={specialty} onChange={setSpecialty} options={[{ value: "all", label: "All" }, ...SPECIALTIES.map((s) => ({ value: s, label: s }))]} />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "onboarding", label: "Onboarding" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>
        <section className="rounded-md border border-hairline bg-surface">
          {rows.length === 0 ? (
            <EmptyState icon={Building2} title="No practices match" body="Try a different search or clear the filters." />
          ) : (
            <>
              <Table>
                <THead>
                  <TR>
                    <TH>Practices</TH>
                    <TH>Specialty</TH>
                    <TH>Phone</TH>
                    <TH>Location</TH>
                    <TH>Providers</TH>
                    <TH>Status</TH>
                    <TH>Color</TH>
                    <TH className="w-8" />
                  </TR>
                </THead>
                <TBody>
                  {paged.slice.map((p) => (
                    <TR key={p.id} className="cursor-pointer hover:bg-slate-50" onClick={() => (navigateTo(`practice-${p.id}`))}>
                      <TD className="font-medium">{p.name}</TD>
                      <TD>{p.specialty}</TD>
                      <TD className="num">{p.phone}</TD>
                      <TD className="num">{p.locations.length}</TD>
                      <TD className="num">{data.providers.filter((r) => r.practiceId === p.id).length}</TD>
                      <TD>
                        <Pill tone={PRACTICE_STATUS[p.status].tone}>{PRACTICE_STATUS[p.status].label}</Pill>
                      </TD>
                      <TD>
                        <span className="inline-block size-3 rounded-full" style={{ background: p.color }} aria-label={`Colour ${p.color}`} />
                      </TD>
                      <TD>
                        <ChevronRight className="size-4 text-subtle" />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <Pagination {...paged} />
            </>
          )}
        </section>
      </PageBody>
      <AddPracticeDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

const COLORS = ["#2563eb", "#16a34a", "#f97316", "#a855f7", "#0ea5e9", "#ef4444", "#14b8a6", "#eab308"];

function AddPracticeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const data = useData();
  const blank = { name: "", specialty: "ENT", phone: "", fax: "", email: "", city: "", zip: "", adminFirst: "", adminLast: "", adminEmail: "", color: COLORS[0] };
  const [f, setF] = React.useState(blank);
  const [tried, setTried] = React.useState(false);
  const errors = {
    name: !f.name.trim() ? "Practice name is required." : data.practices.some((p) => p.name.toLowerCase() === f.name.trim().toLowerCase()) ? "A practice with this name already exists." : null,
    phone: f.phone.replace(/\D/g, "").length !== 10 ? "Enter a 10-digit phone number." : null,
    fax: f.fax.replace(/\D/g, "").length !== 10 ? "Enter a 10-digit fax number." : null,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email) ? "Enter the email where final reports go." : null,
    city: !f.city.trim() ? "City is required." : null,
    adminFirst: !f.adminFirst.trim() ? "Required." : null,
    adminEmail: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.adminEmail) ? "Enter the practice admin's email." : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const save = () => {
    setTried(true);
    if (!valid) return;
    const id = uid("pr");
    const p: Practice = {
      id,
      name: f.name.trim(),
      specialty: f.specialty,
      phone: f.phone,
      fax: f.fax,
      reportEmail: f.email,
      color: f.color,
      status: "onboarding",
      billingType: "by_test",
      requiresTwoFactor: true,
      workingHours: { start: "08:00", end: "17:30", days: ["Mon", "Tue", "Wed", "Thu", "Fri"] },
      locations: [{ id: uid("pl"), name: `${f.name.trim()} - ${f.city.trim()}`, address: { line1: "", city: f.city.trim(), state: "TX", zip: f.zip }, geo: { lat: 30.27, lng: -97.74 } }],
      customPanel: testCatalog.map((t) => ({ testId: t.id, price: 15000, inPanel: true, defaultSelected: false })),
      bundles: [],
      contacts: [
        {
          id: uid("pc"),
          name: `${f.adminFirst.trim()} ${f.adminLast.trim()}`.trim(),
          email: f.adminEmail,
          phone: "",
          locationId: "",
          role: "Practice Admin",
          title: "Practice admin",
          status: "active",
          notify: { cancellations: true, finalResults: true, scheduling: true, insurance: true, dailySummary: true },
        },
      ],
      documents: [],
    };
    data.addPractice(p);
    toast.success("Practice added", { description: `Onboarding link sent to ${f.adminEmail}.` });
    setF(blank);
    setTried(false);
    onOpenChange(false);
    navigateTo(`practice-${id}`);
  };
  const E = (k: keyof typeof errors) => (tried ? errors[k] : null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add practice"
        description="The practice admin receives an onboarding link to finish locations, contacts and providers."
        className="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={save}>Save & Send</Button>
          </>
        }
      >
        <div className="space-y-5">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-[13px] font-semibold">Practice information</legend>
            <Field label="Name" className="sm:col-span-2" error={E("name")}>
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} invalid={!!E("name")} placeholder="e.g. Burson ENT" />
            </Field>
            <Field label="Clinic specialty">
              <Select value={f.specialty} onValueChange={(v) => setF({ ...f, specialty: v })}>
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
            <Field label="Report email" error={E("email")}>
              <Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} invalid={!!E("email")} placeholder="reports@practice.com" />
            </Field>
            <Field label="Office phone" error={E("phone")}>
              <Input value={f.phone} onChange={(e) => setF({ ...f, phone: formatPhone(e.target.value) })} invalid={!!E("phone")} />
            </Field>
            <Field label="Office fax" error={E("fax")}>
              <Input value={f.fax} onChange={(e) => setF({ ...f, fax: formatPhone(e.target.value) })} invalid={!!E("fax")} />
            </Field>
            <Field label="City" error={E("city")}>
              <Input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} invalid={!!E("city")} />
            </Field>
            <Field label="ZIP" optional>
              <Input value={f.zip} onChange={(e) => setF({ ...f, zip: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
            </Field>
            <Field label="Color config" className="sm:col-span-2">
              <div className="flex gap-2">
                {COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setF({ ...f, color: c })} aria-label={`Colour ${c}`} className={`size-6 rounded-full ring-offset-2 ${f.color === c ? "ring-2 ring-primary" : ""}`} style={{ background: c }} />
                ))}
              </div>
            </Field>
          </fieldset>
          <fieldset className="grid gap-3 sm:grid-cols-3">
            <legend className="mb-2 text-[13px] font-semibold">Send onboarding link to</legend>
            <Field label="First name" error={E("adminFirst")}>
              <Input value={f.adminFirst} onChange={(e) => setF({ ...f, adminFirst: e.target.value })} invalid={!!E("adminFirst")} />
            </Field>
            <Field label="Last name" optional>
              <Input value={f.adminLast} onChange={(e) => setF({ ...f, adminLast: e.target.value })} />
            </Field>
            <Field label="Email" error={E("adminEmail")}>
              <Input value={f.adminEmail} onChange={(e) => setF({ ...f, adminEmail: e.target.value })} invalid={!!E("adminEmail")} />
            </Field>
          </fieldset>
        </div>
      </DialogContent>
    </Dialog>
  );
}
