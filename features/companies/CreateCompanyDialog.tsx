"use client";

import * as React from "react";
import { ImageUp, X } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import {
  adminApi,
  type CompanyContact,
  type CompanyCreated,
} from "@/lib/admin-api";
import { createCompanySchema, fieldErrors } from "@/lib/validation";
import {
  CONTACT_FIELDS,
  contactErrors,
  logoFileError,
} from "./CompanyProfileEditor";
import { describeCompanyError } from "./company-ui";

const EMPTY = {
  name: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  fax: "",
  companyEmail: "",
  website: "",
};
type FormValues = typeof EMPTY;
type Errors = Partial<Record<keyof FormValues | "form" | "logo", string>>;

/** The form's contact fields, as the API names them. The owner's email is a different field. */
const contactOf = (v: FormValues): CompanyContact => ({
  phone: v.phone,
  fax: v.fax,
  email: v.companyEmail,
  website: v.website,
});
const formKey = (k: keyof CompanyContact): keyof FormValues =>
  k === "email" ? "companyEmail" : k;

function check(v: FormValues): Errors {
  const errors = fieldErrors(createCompanySchema, v) as Errors;
  for (const [k, message] of Object.entries(contactErrors(contactOf(v))))
    errors[formKey(k as keyof CompanyContact)] = message;
  return errors;
}

/** Puts an API refusal beside the field it is about. What was typed stays in the form. */
function placeError(reason: unknown): Errors {
  const message = describeCompanyError(reason);
  if (reason instanceof ApiError && reason.code === "CONFLICT_UNIQUE") {
    if (/email/i.test(reason.message) && !/name/i.test(reason.message))
      return { email: message };
    if (/company/i.test(reason.message) && !/email/i.test(reason.message))
      return { name: message };
  }
  return { form: message };
}

/**
 * New company and its owner (SA7), with its logo and contact details if known (SA13). The logo is
 * uploaded once the company exists; if that fails the company is still made and the parent still
 * shows the one-time link, and the logo can be added from the company's page.
 */
export function CreateCompanyDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (result: CompanyCreated) => void;
}) {
  const [values, setValues] = React.useState(EMPTY);
  const [errors, setErrors] = React.useState<Errors>({});
  const [busy, setBusy] = React.useState<null | "create" | "logo">(null);
  // The chosen logo and a local preview of it (a blob: URL). The file leaves the browser only once the company exists.
  const [logo, setLogoState] = React.useState<{
    file: File;
    url: string;
  } | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const urlRef = React.useRef<string | null>(null);
  const setLogo = (file: File | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    urlRef.current = url;
    setLogoState(file && url ? { file, url } : null);
  };
  React.useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );
  const set =
    (key: keyof FormValues) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [key]: e.target.value }));

  const reset = () => {
    setValues(EMPTY);
    setErrors({});
    setLogo(null);
  };

  const close = (next: boolean) => {
    if (busy) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const pick = (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    const refused = logoFileError(file);
    setErrors((e) => ({ ...e, logo: refused ?? undefined }));
    if (!refused) setLogo(file);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = check(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy("create");
    let result: CompanyCreated;
    try {
      const contact = contactOf(values);
      result = await adminApi.createCompany({
        name: values.name.trim(),
        owner: {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim(),
        },
        ...Object.fromEntries(
          Object.entries(contact)
            .map(([k, v]) => [k, v.trim()])
            .filter(([, v]) => v !== ""),
        ),
      });
    } catch (reason) {
      setErrors(placeError(reason));
      setBusy(null);
      return;
    }
    // The company exists now. A logo that fails to upload must not hide the one-time link.
    if (logo) {
      setBusy("logo");
      try {
        result = {
          ...result,
          company: await adminApi.uploadLogo(result.company.id, logo.file),
        };
      } catch (reason) {
        toast.error(
          `The company was created, but its logo did not upload: ${describeCompanyError(reason)} Add it from the company's page.`,
        );
      }
    }
    setBusy(null);
    reset();
    onCreated(result);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        title="New company"
        description="Creates the company and its owner's account."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => close(false)}
              disabled={busy !== null}
            >
              Cancel
            </Button>
            <Button type="submit" form="new-company" disabled={busy !== null}>
              {busy === "create"
                ? "Creating…"
                : busy === "logo"
                  ? "Uploading logo…"
                  : "Create"}
            </Button>
          </>
        }
      >
        <form
          id="new-company"
          onSubmit={submit}
          className="space-y-4"
          noValidate
        >
          <Field label="Company name" htmlFor="co-name" error={errors.name}>
            <Input
              id="co-name"
              value={values.name}
              onChange={set("name")}
              maxLength={160}
              autoFocus
              disabled={busy !== null}
            />
          </Field>

          <p className="border-t border-line-soft pt-4 text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle">Owner</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="First name"
              htmlFor="co-first"
              error={errors.firstName}
            >
              <Input
                id="co-first"
                value={values.firstName}
                onChange={set("firstName")}
                maxLength={80}
                disabled={busy !== null}
              />
            </Field>
            <Field label="Last name" htmlFor="co-last" error={errors.lastName}>
              <Input
                id="co-last"
                value={values.lastName}
                onChange={set("lastName")}
                maxLength={80}
                disabled={busy !== null}
              />
            </Field>
          </div>
          <Field
            label="Email"
            htmlFor="co-email"
            error={errors.email}
            hint="We email them a set-password link when email is set up, and show you the link once either way."
          >
            <Input
              id="co-email"
              type="email"
              value={values.email}
              onChange={set("email")}
              maxLength={254}
              disabled={busy !== null}
            />
          </Field>

          <div className="border-t border-line-soft pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle">
              Report details
            </p>
            <p className="text-[12px] text-subtle">
              Optional. Shown at the top of the company&apos;s signed reports.
              The owner can change them later.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex h-16 w-36 shrink-0 items-center justify-center overflow-hidden rounded-md theme-light border border-hairline bg-white p-2"
              aria-label="Logo preview"
            >
              {logo ? (
                // A local file preview (blob: URL), so next/image does not apply.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logo.url}
                  alt="Chosen logo"
                  className="block h-full w-full object-contain"
                />
              ) : (
                <span className="text-[11.5px] text-subtle">No logo</span>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              id="co-logo"
              onChange={(e) => pick(e.target.files?.[0])}
              disabled={busy !== null}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
                disabled={busy !== null}
              >
                <ImageUp /> {logo ? "Choose another" : "Choose logo"}
              </Button>
              {logo && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setLogo(null)}
                  disabled={busy !== null}
                >
                  <X /> Remove
                </Button>
              )}
            </div>
            <p className="w-full text-[12px] text-subtle">
              PNG or JPEG, up to 1 MB.
            </p>
            {errors.logo && (
              <p role="alert" className="w-full text-[12px] text-danger-text">
                {errors.logo}
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {CONTACT_FIELDS.map((f) => {
              const key = formKey(f.key);
              return (
                <Field
                  key={f.key}
                  label={f.label}
                  htmlFor={`co-${key}`}
                  optional
                  error={errors[key]}
                >
                  <Input
                    id={`co-${key}`}
                    type={f.type ?? "text"}
                    value={values[key]}
                    onChange={set(key)}
                    placeholder={f.placeholder}
                    maxLength={f.max}
                    disabled={busy !== null}
                  />
                </Field>
              );
            })}
          </div>

          {errors.form && (
            <p
              role="alert"
              className="rounded-ctl-sm bg-danger-soft px-3 py-2 text-[12.5px] text-danger-text"
            >
              {errors.form}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
