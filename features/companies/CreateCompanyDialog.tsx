"use client";

import * as React from "react";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { adminApi, type CompanyCreated } from "@/lib/admin-api";
import { describeCompanyError } from "./company-ui";

const EMPTY = { name: "", firstName: "", lastName: "", email: "" };
type FormValues = typeof EMPTY;
type Errors = Partial<Record<keyof FormValues | "form", string>>;

function check(v: FormValues): Errors {
  const e: Errors = {};
  if (v.name.trim().length < 2) e.name = "Enter the company name.";
  if (!v.firstName.trim()) e.firstName = "Enter the owner's first name.";
  if (!v.lastName.trim()) e.lastName = "Enter the owner's last name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = "Enter a valid email address.";
  return e;
}

/** Puts an API refusal beside the field it is about. What was typed stays in the form. */
function placeError(reason: unknown): Errors {
  const message = describeCompanyError(reason);
  if (reason instanceof ApiError && reason.code === "CONFLICT_UNIQUE") {
    if (/email/i.test(reason.message) && !/name/i.test(reason.message)) return { email: message };
    if (/company/i.test(reason.message) && !/email/i.test(reason.message)) return { name: message };
  }
  return { form: message };
}

/** New company and its owner (SA7). On success the parent shows the one-time link. */
export function CreateCompanyDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: (result: CompanyCreated) => void }) {
  const [values, setValues] = React.useState(EMPTY);
  const [errors, setErrors] = React.useState<Errors>({});
  const [busy, setBusy] = React.useState(false);
  const set = (key: keyof FormValues) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const close = (next: boolean) => {
    if (busy) return;
    if (!next) {
      setValues(EMPTY);
      setErrors({});
    }
    onOpenChange(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = check(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const result = await adminApi.createCompany({
        name: values.name.trim(),
        owner: { firstName: values.firstName.trim(), lastName: values.lastName.trim(), email: values.email.trim() },
      });
      setValues(EMPTY);
      setErrors({});
      onCreated(result);
    } catch (reason) {
      setErrors(placeError(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        title="New company"
        description="Creates the company, its roles and its owner's account."
        footer={
          <>
            <Button variant="outline" onClick={() => close(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" form="new-company" disabled={busy}>
              {busy ? "Creating…" : "Create"}
            </Button>
          </>
        }
      >
        <form id="new-company" onSubmit={submit} className="space-y-3" noValidate>
          <Field label="Company name" htmlFor="co-name" error={errors.name}>
            <Input id="co-name" value={values.name} onChange={set("name")} maxLength={160} autoFocus />
          </Field>
          <p className="pt-1 text-[12.5px] font-semibold text-ink">Owner</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="First name" htmlFor="co-first" error={errors.firstName}>
              <Input id="co-first" value={values.firstName} onChange={set("firstName")} maxLength={80} />
            </Field>
            <Field label="Last name" htmlFor="co-last" error={errors.lastName}>
              <Input id="co-last" value={values.lastName} onChange={set("lastName")} maxLength={80} />
            </Field>
          </div>
          <Field label="Email" htmlFor="co-email" error={errors.email} hint="We email them a set-password link when email is set up, and show you the link once either way.">
            <Input id="co-email" type="email" value={values.email} onChange={set("email")} maxLength={254} />
          </Field>
          {errors.form && <p role="alert" className="rounded bg-rose-50 px-2 py-1.5 text-[12.5px] text-rose-700">{errors.form}</p>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
