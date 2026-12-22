"use client";

import * as React from "react";
import { ArrowLeft, Calendar, Check, Phone, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import type { Patient } from "@/types/domain";
import { useCatalog } from "@/context/Catalog";
import { api, describeApiError } from "@/lib/api";
import { fmtUS } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Field } from "@/components/shared/Form";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PatientForm, blankPatient, patientErrors, type PatientDraft } from "../PatientForm";

interface Props {
  practiceId: string;
  setPracticeId: (v: string) => void;
  lockPractice: boolean;
  patientId: string;
  setPatientId: (v: string) => void;
}

/** Step 1: find a patient of the practice, or add one. Patients come from and are saved to the API. */
export function StepPatient({ practiceId, setPracticeId, lockPractice, patientId, setPatientId }: Props) {
  const catalog = useCatalog();
  const practice = catalog.practice(practiceId);
  const [q, setQ] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<PatientDraft>(() => blankPatient(practiceId, practice?.locations[0]?.address.city));

  const needle = q.trim().toLowerCase();
  const patients = catalog.patients.filter((p) => p.practiceId === practiceId && (!needle || `${p.firstName} ${p.lastName} ${p.mrn}`.toLowerCase().includes(needle)));
  const selected = catalog.patient(patientId);

  const save = async () => {
    setTried(true);
    if (Object.values(patientErrors(draft)).some(Boolean)) return;
    const dup = catalog.patients.find((p) => p.practiceId === practiceId && p.firstName.toLowerCase() === draft.firstName.trim().toLowerCase() && p.lastName.toLowerCase() === draft.lastName.trim().toLowerCase() && p.dob === draft.dob);
    if (dup) {
      setPatientId(dup.id);
      setAdding(false);
      return toast.info("Patient already exists", { description: "We selected the existing record instead of creating a duplicate." });
    }
    setSaving(true);
    setSaveError(null);
    try {
      const { practiceId: _practiceId, ...rest } = draft;
      void _practiceId;
      const created = await api.post<Patient>("patients", { ...rest, firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), practiceId });
      catalog.addPatient(created);
      setPatientId(created.id);
      setAdding(false);
      toast.success("Patient added", { description: `${created.firstName} ${created.lastName}` });
    } catch (reason) {
      // The form keeps what the user typed.
      setSaveError(describeApiError(reason, "The patient could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  if (adding) {
    return (
      <section className="rounded-md border border-hairline bg-surface p-5">
        <button type="button" onClick={() => setAdding(false)} className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-primary hover:underline">
          <ArrowLeft className="size-3.5" /> Back to search
        </button>
        <h2 className="mb-3 text-[15px] font-semibold">Patient information</h2>
        {saveError && (
          <div className="mb-3">
            <Banner tone="danger" title="The patient was not saved">
              {saveError}
            </Banner>
          </div>
        )}
        <PatientForm value={{ ...draft, practiceId }} onChange={setDraft} showErrors={tried} />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAdding(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save patient"}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        {!lockPractice && (
          <Field label="Practice">
            <Select
              value={practiceId}
              onValueChange={(v) => {
                setPracticeId(v);
                setPatientId("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select practice" />
              </SelectTrigger>
              <SelectContent>
                {catalog.practices
                  .filter((p) => p.status === "active")
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patient by name or MRN" className="pl-8" disabled={!practiceId} aria-label="Search patient" />
          </div>
          <Button
            variant="outline-primary"
            disabled={!practiceId}
            onClick={() => {
              setDraft(blankPatient(practiceId, practice?.locations[0]?.address.city));
              setTried(false);
              setSaveError(null);
              setAdding(true);
            }}
          >
            <Plus /> Add new patient
          </Button>
        </div>
        {practiceId ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {patients.map((p) => {
              const active = p.id === patientId;
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => setPatientId(p.id)} className={cn("relative w-full rounded-md border bg-surface p-3 text-left transition hover:border-primary", active ? "border-primary ring-1 ring-primary" : "border-hairline")} aria-pressed={active}>
                    {active && (
                      <span className="absolute right-2 top-2 grid size-4 place-items-center rounded-full bg-primary text-white">
                        <Check className="size-3" />
                      </span>
                    )}
                    <p className="text-[13px] font-semibold">
                      {p.firstName} {p.lastName}
                    </p>
                    <p className="mt-1 flex items-center gap-3 text-[12px] text-subtle">
                      <span className="flex items-center gap-1">
                        <Calendar className="size-3" /> {fmtUS(p.dob)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Phone className="size-3" /> {p.phone}
                      </span>
                    </p>
                  </button>
                </li>
              );
            })}
            {patients.length === 0 && (
              <li className="col-span-full rounded-md border border-dashed border-hairline bg-surface p-6 text-center text-[12.5px] text-subtle">
                {needle ? `No patient matches “${q}”. Use Add new patient.` : "This practice has no patients yet. Use Add new patient."}
              </li>
            )}
          </ul>
        ) : (
          <p className="text-[12.5px] text-subtle">Select a practice to search its patients.</p>
        )}
      </div>
      <aside>
        {selected ? (
          <section className="rounded-md border border-hairline bg-surface p-4">
            <p className="mb-3 rounded bg-amber-50 px-2 py-1.5 text-[12px] text-amber-800">Please verify the patient&apos;s information before proceeding</p>
            <dl className="space-y-2 text-[12.5px]">
              {(
                [
                  ["First name", selected.firstName],
                  ["Last name", selected.lastName],
                  ["DOB", fmtUS(selected.dob)],
                  ["Gender", selected.sex === "F" ? "Female" : selected.sex === "M" ? "Male" : "Not stated"],
                  ["Phone", selected.phone],
                  ["Email", selected.email || "—"],
                  ["Insurance", selected.insurance ? selected.insurance.payer : "Self-pay"],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex gap-3">
                  <dt className="w-20 shrink-0 font-medium">{k}</dt>
                  <dd className="num min-w-0 break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : (
          <div className="rounded-md border border-dashed border-hairline p-6 text-center text-[12.5px] text-subtle">Select a patient to check their details here.</div>
        )}
      </aside>
    </div>
  );
}
