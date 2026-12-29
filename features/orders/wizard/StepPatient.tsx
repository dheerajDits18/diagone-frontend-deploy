"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  Phone,
  Plus,
  Search,
  SearchX,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Avatar,
  Placeholder,
  SectionLabel,
  StepCard,
  tileClass,
} from "./WizardChrome";
import {
  PatientForm,
  blankPatient,
  patientErrors,
  type PatientDraft,
} from "../PatientForm";

interface Props {
  practiceId: string;
  setPracticeId: (v: string) => void;
  lockPractice: boolean;
  patientId: string;
  setPatientId: (v: string) => void;
}

/** Step 1: find a patient of the practice, or add one. Patients come from and are saved to the API. */
export function StepPatient({
  practiceId,
  setPracticeId,
  lockPractice,
  patientId,
  setPatientId,
}: Props) {
  const catalog = useCatalog();
  const practice = catalog.practice(practiceId);
  const [q, setQ] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<PatientDraft>(() =>
    blankPatient(practiceId, practice?.locations[0]?.address.city),
  );

  const needle = q.trim().toLowerCase();
  const patients = catalog.patients.filter(
    (p) =>
      p.practiceId === practiceId &&
      (!needle ||
        `${p.firstName} ${p.lastName} ${p.mrn}`.toLowerCase().includes(needle)),
  );
  const selected = catalog.patient(patientId);

  const save = async () => {
    setTried(true);
    if (Object.values(patientErrors(draft)).some(Boolean)) return;
    const dup = catalog.patients.find(
      (p) =>
        p.practiceId === practiceId &&
        p.firstName.toLowerCase() === draft.firstName.trim().toLowerCase() &&
        p.lastName.toLowerCase() === draft.lastName.trim().toLowerCase() &&
        p.dob === draft.dob,
    );
    if (dup) {
      setPatientId(dup.id);
      setAdding(false);
      return toast.info("Patient already exists", {
        description:
          "We selected the existing record instead of creating a duplicate.",
      });
    }
    setSaving(true);
    setSaveError(null);
    try {
      const { practiceId: _practiceId, ...rest } = draft;
      void _practiceId;
      const created = await api.post<Patient>("patients", {
        ...rest,
        firstName: draft.firstName.trim(),
        lastName: draft.lastName.trim(),
        practiceId,
      });
      catalog.addPatient(created);
      setPatientId(created.id);
      setAdding(false);
      toast.success("Patient added", {
        description: `${created.firstName} ${created.lastName}`,
      });
    } catch (reason) {
      // The form keeps what the user typed.
      setSaveError(describeApiError(reason, "The patient could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  if (adding) {
    return (
      <StepCard
        icon={UserPlus}
        title="Add new patient"
        description={
          practice ? `Saved to ${practice.name}'s patients.` : undefined
        }
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAdding(false)}
            disabled={saving}
          >
            <ArrowLeft /> Back to search
          </Button>
        }
      >
        {saveError && (
          <div className="mb-4">
            <Banner tone="danger" title="The patient was not saved">
              {saveError}
            </Banner>
          </div>
        )}
        <PatientForm
          value={{ ...draft, practiceId }}
          onChange={setDraft}
          showErrors={tried}
        />
        <div className="mt-5 flex justify-end gap-2 border-t border-line-soft pt-4">
          <Button
            variant="outline"
            onClick={() => setAdding(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save patient"}
          </Button>
        </div>
      </StepCard>
    );
  }

  return (
    <div className="space-y-5">
      <StepCard
        icon={Users}
        title="Find a patient"
        description={
          practiceId
            ? `${patients.length} ${patients.length === 1 ? "patient" : "patients"}${needle ? " match" : ""}`
            : "Choose a practice first"
        }
        actions={
          <Button
            variant="outline-primary"
            disabled={!practiceId}
            onClick={() => {
              setDraft(
                blankPatient(practiceId, practice?.locations[0]?.address.city),
              );
              setTried(false);
              setSaveError(null);
              setAdding(true);
            }}
          >
            <Plus /> Add new patient
          </Button>
        }
      >
        <div
          className={cn(
            "grid gap-3",
            !lockPractice && "md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]",
          )}
        >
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
          <Field label="Search">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle"
                aria-hidden
              />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search patient by name or MRN"
                className="pl-9"
                disabled={!practiceId}
                aria-label="Search patient"
              />
            </div>
          </Field>
        </div>

        <div className="mt-5">
          {practiceId ? (
            patients.length > 0 ? (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {patients.map((p) => {
                  const active = p.id === patientId;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setPatientId(p.id)}
                        className={cn(
                          tileClass(active),
                          "flex items-center gap-3",
                        )}
                        aria-pressed={active}
                      >
                        <Avatar
                          name={`${p.firstName} ${p.lastName}`}
                          className={
                            active ? "bg-primary text-white" : undefined
                          }
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-semibold text-ink">
                            {p.firstName} {p.lastName}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-subtle">
                            <span className="num inline-flex items-center gap-1">
                              <Calendar className="size-3" aria-hidden />{" "}
                              {fmtUS(p.dob)}
                            </span>
                            <span className="num inline-flex items-center gap-1">
                              <Phone className="size-3" aria-hidden /> {p.phone}
                            </span>
                          </span>
                        </span>
                        {active && (
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-white">
                            <Check className="size-3" strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Placeholder
                icon={SearchX}
                title={needle ? `No patient matches “${q}”` : "No patients yet"}
                body={
                  needle
                    ? "Check the spelling, or use Add new patient."
                    : "This practice has no patients yet. Use Add new patient."
                }
              />
            )
          ) : (
            <Placeholder
              icon={Building2}
              title="Select a practice"
              body="Choose the practice this order is for to search its patients."
            />
          )}
        </div>
      </StepCard>

      {selected ? (
        <StepCard
          icon={UserCheck}
          title="Verify patient details"
          description={`${selected.firstName} ${selected.lastName}`}
        >
          <div className="mb-4 flex items-center gap-2 rounded-ctl border border-warn/25 bg-warn-soft px-3 py-2 text-[12.5px] text-warn-text">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            Please verify the patient&apos;s information before proceeding
          </div>
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
            {(
              [
                ["First name", selected.firstName],
                ["Last name", selected.lastName],
                ["Date of birth", fmtUS(selected.dob)],
                [
                  "Gender",
                  selected.sex === "F"
                    ? "Female"
                    : selected.sex === "M"
                      ? "Male"
                      : "Not stated",
                ],
                ["Phone", selected.phone],
                ["Email", selected.email || "—"],
                [
                  "Insurance",
                  selected.insurance ? selected.insurance.payer : "Self-pay",
                ],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt>
                  <SectionLabel>{k}</SectionLabel>
                </dt>
                <dd className="num mt-1 break-words text-[13.5px] font-medium text-ink">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </StepCard>
      ) : (
        practiceId && (
          <Placeholder
            icon={UserRound}
            title="No patient selected"
            body="Pick a patient above, or add a new one, to check their details here."
          />
        )
      )}
    </div>
  );
}
