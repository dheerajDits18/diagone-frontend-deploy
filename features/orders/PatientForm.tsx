"use client";

import * as React from "react";
import type { Patient } from "@/types/domain";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, RadioGroup } from "@/components/shared/Form";
import { formatPhone } from "@/features/practices/forms";
import { DEMO_TODAY } from "@/lib/dates";

export type PatientDraft = Omit<Patient, "id" | "mrn">;

export const LANGUAGES = ["English", "Spanish", "Vietnamese", "Korean", "Chinese", "Arabic", "Other"];
export const PAYERS = ["Medicare Part B", "Aetna Medicare Advantage", "Blue Cross Blue Shield of Texas", "UnitedHealthcare", "Cigna", "Humana", "Tricare"];

export function blankPatient(practiceId: string, city = "Austin"): PatientDraft {
  return {
    practiceId,
    firstName: "",
    lastName: "",
    dob: "",
    sex: "X",
    phone: "",
    email: "",
    language: "English",
    address: { line1: "", city, state: "TX", zip: "" },
    insurance: null,
  };
}

export function patientErrors(p: PatientDraft) {
  return {
    firstName: !p.firstName.trim() ? "First name is required." : null,
    lastName: !p.lastName.trim() ? "Last name is required." : null,
    dob: !p.dob ? "Date of birth is required." : p.dob > DEMO_TODAY ? "Date of birth can't be in the future." : null,
    phone: p.phone.replace(/\D/g, "").length !== 10 ? "Enter a 10-digit phone number." : null,
    email: p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email) ? "Enter a valid email address." : null,
  };
}

/** Patient information form: "*All fields required unless optional". */
export function PatientForm({ value, onChange, showErrors }: { value: PatientDraft; onChange: (p: PatientDraft) => void; showErrors: boolean }) {
  const e = patientErrors(value);
  const err = (k: keyof typeof e) => (showErrors ? e[k] : null);
  const ins = value.insurance;
  return (
    <div className="space-y-4">
      <p className="text-[12px] text-subtle">*All fields required unless noted optional</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="First name" error={err("firstName")}>
          <Input value={value.firstName} onChange={(ev) => onChange({ ...value, firstName: ev.target.value })} invalid={!!err("firstName")} placeholder="Enter first name" />
        </Field>
        <Field label="Last name" error={err("lastName")}>
          <Input value={value.lastName} onChange={(ev) => onChange({ ...value, lastName: ev.target.value })} invalid={!!err("lastName")} placeholder="Enter last name" />
        </Field>
        <Field label="Date of birth" error={err("dob")}>
          <Input type="date" max={DEMO_TODAY} value={value.dob} onChange={(ev) => onChange({ ...value, dob: ev.target.value })} invalid={!!err("dob")} />
        </Field>
        <Field label="Language">
          <Select value={value.language} onValueChange={(v) => onChange({ ...value, language: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Gender" optional className="sm:col-span-2">
          <RadioGroup
            name="sex"
            value={value.sex === "X" ? "" : value.sex}
            onChange={(v) => onChange({ ...value, sex: v as Patient["sex"] })}
            options={[
              { value: "M", label: "Male" },
              { value: "F", label: "Female" },
            ]}
          />
        </Field>
        <Field label="Phone" error={err("phone")}>
          <Input value={value.phone} onChange={(ev) => onChange({ ...value, phone: formatPhone(ev.target.value) })} invalid={!!err("phone")} placeholder="(512) 555-0100" />
        </Field>
        <Field label="Email" optional error={err("email")}>
          <Input type="email" value={value.email} onChange={(ev) => onChange({ ...value, email: ev.target.value })} invalid={!!err("email")} placeholder="name@email.com" />
        </Field>
        <Field label="Address" optional className="sm:col-span-2">
          <Input value={value.address.line1} onChange={(ev) => onChange({ ...value, address: { ...value.address, line1: ev.target.value } })} placeholder="Street address" />
        </Field>
        <Field label="City" optional>
          <Input value={value.address.city} onChange={(ev) => onChange({ ...value, address: { ...value.address, city: ev.target.value } })} />
        </Field>
        <Field label="ZIP" optional>
          <Input value={value.address.zip} onChange={(ev) => onChange({ ...value, address: { ...value.address, zip: ev.target.value.replace(/\D/g, "").slice(0, 5) } })} />
        </Field>
        <Field label="Insurance provider" optional>
          <Select
            value={ins?.payer ?? "none"}
            onValueChange={(v) => onChange({ ...value, insurance: v === "none" ? null : { payer: v, memberId: ins?.memberId ?? "", groupNumber: ins?.groupNumber ?? "", subscriber: "Self" } })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No insurance / self-pay</SelectItem>
              {PAYERS.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Member ID" optional>
          <Input disabled={!ins} value={ins?.memberId ?? ""} onChange={(ev) => ins && onChange({ ...value, insurance: { ...ins, memberId: ev.target.value.toUpperCase() } })} className="num" />
        </Field>
      </div>
    </div>
  );
}
