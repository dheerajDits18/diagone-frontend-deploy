"use client";

import * as React from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { LogoMark } from "@/components/layout/Logo";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { adminApi, type CompanyContact } from "@/lib/admin-api";
import type { Company } from "@/types/domain";
import { describeCompanyError } from "./company-ui";

const MAX_LOGO_BYTES = 1024 * 1024;
const PHONE = /^[0-9()+\-. ]*(?:(?:x|ext\.?) ?[0-9]+)?$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELDS: {
  key: keyof CompanyContact;
  label: string;
  placeholder: string;
  type?: string;
  max: number;
}[] = [
  {
    key: "phone",
    label: "Main phone",
    placeholder: "(512) 555-0100",
    type: "tel",
    max: 40,
  },
  {
    key: "fax",
    label: "Fax",
    placeholder: "(512) 555-0101",
    type: "tel",
    max: 40,
  },
  {
    key: "email",
    label: "Support email",
    placeholder: "support@example.com",
    type: "email",
    max: 254,
  },
  {
    key: "website",
    label: "Website",
    placeholder: "www.example.com",
    max: 200,
  },
];

const contactOf = (c: Company): CompanyContact => ({
  phone: c.phone,
  fax: c.fax,
  email: c.email,
  website: c.website,
});

function validate(
  v: CompanyContact,
): Partial<Record<keyof CompanyContact, string>> {
  const e: Partial<Record<keyof CompanyContact, string>> = {};
  if (!PHONE.test(v.phone.trim()))
    e.phone = "Use digits, spaces and ( ) + - . only.";
  if (!PHONE.test(v.fax.trim()))
    e.fax = "Use digits, spaces and ( ) + - . only.";
  if (v.email.trim() && !EMAIL.test(v.email.trim()))
    e.email = "Enter a valid email address.";
  return e;
}

/**
 * The company's report letterhead: contact details and logo. The signed report PDF is headed with these
 * (P3). Reports already signed keep the letterhead they were made with.
 */
export function CompanyLetterhead({
  company,
  onSaved,
  onConflict,
}: {
  company: Company;
  onSaved: (c: Company) => void;
  onConflict: () => Promise<void>;
}) {
  const [values, setValues] = React.useState<CompanyContact>(() =>
    contactOf(company),
  );
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof CompanyContact, string>>
  >({});
  const [busy, setBusy] = React.useState<null | "save" | "upload" | "remove">(
    null,
  );
  const [logoError, setLogoError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  // Take the saved values when the company changes elsewhere (a reload after a conflict).
  const savedKey = `${company.id}:${company.version}`;
  const [seen, setSeen] = React.useState(savedKey);
  if (seen !== savedKey) {
    setSeen(savedKey);
    setValues(contactOf(company));
  }

  const saved = contactOf(company);
  const changed = (Object.keys(saved) as (keyof CompanyContact)[]).filter(
    (k) => values[k].trim() !== saved[k],
  );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    if (!changed.length) return;
    setBusy("save");
    try {
      const body: Partial<CompanyContact> = {};
      for (const k of changed) body[k] = values[k].trim();
      onSaved(
        await adminApi.updateCompany(company.id, {
          ...body,
          version: company.version,
        }),
      );
      toast.success("Letterhead saved. Reports signed from now on use it.");
    } catch (reason) {
      // The API client has already toasted the failure.
      if (reason instanceof ApiError && reason.code === "VERSION_CONFLICT")
        void onConflict();
    } finally {
      setBusy(null);
    }
  };

  const upload = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    setLogoError(null);
    if (!["image/png", "image/jpeg"].includes(file.type))
      return setLogoError("Choose a PNG or JPEG image.");
    if (file.size > MAX_LOGO_BYTES)
      return setLogoError("The logo can be up to 1 MB.");
    setBusy("upload");
    try {
      onSaved(await adminApi.uploadLogo(company.id, file));
      toast.success("Logo uploaded.");
    } catch (reason) {
      setLogoError(describeCompanyError(reason));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("remove");
    setLogoError(null);
    try {
      onSaved(await adminApi.removeLogo(company.id));
      toast.success("Logo removed. Reports show the Diagone mark instead.");
    } catch (reason) {
      setLogoError(describeCompanyError(reason));
    } finally {
      setBusy(null);
    }
  };

  const preview = { ...values };
  return (
    <section className="max-w-3xl space-y-4 rounded-md border border-hairline bg-surface p-4">
      <div>
        <h3 className="text-[14px] font-semibold text-ink">
          Report letterhead
        </h3>
        <p className="mt-0.5 text-[12.5px] text-muted">
          Heads every signed report PDF for this company. Reports already signed
          keep the letterhead they were made with.
        </p>
      </div>

      {/* Preview, laid out like the PDF header. */}
      <div
        className="flex items-start justify-between gap-6 rounded-md border border-hairline px-5 py-4"
        aria-label="Letterhead preview"
      >
        <div className="min-w-0 text-[12px] leading-5 text-ink">
          <p className="text-xl font-light text-accent">
            Vestibular Diagnosis Report
          </p>
          <p className="mt-2 font-semibold">{company.name}</p>
          {preview.phone.trim() && <p>Main phone: {preview.phone}</p>}
          {preview.fax.trim() && <p>Fax: {preview.fax}</p>}
          {preview.email.trim() && (
            <p className="text-accent">Email: {preview.email}</p>
          )}
          {preview.website.trim() && (
            <p className="text-primary underline">{preview.website}</p>
          )}
        </div>
        <div className="flex w-36 shrink-0 flex-col items-center justify-center">
          {company.hasLogo ? (
            // A proxied API image: next/image would need the proxy listed as a remote pattern.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={adminApi.logoSrc(company.id, company.version)}
              alt={`${company.name} logo`}
              className="max-h-16 max-w-36 object-contain"
            />
          ) : (
            <>
              <LogoMark tone="brand" className="size-11" />
              <span className="mt-1 max-w-36 truncate text-center text-[13px] font-bold tracking-wide text-accent">
                {company.name.toUpperCase()}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg"
          className="sr-only"
          id="company-logo"
          onChange={(e) => void upload(e.target.files?.[0])}
          disabled={busy !== null}
        />
        <Button
          variant="outline"
          onClick={() => fileRef.current?.click()}
          disabled={busy !== null}
        >
          <ImageUp />{" "}
          {busy === "upload"
            ? "Uploading…"
            : company.hasLogo
              ? "Replace logo"
              : "Upload logo"}
        </Button>
        {company.hasLogo && (
          <Button
            variant="destructive-outline"
            onClick={remove}
            disabled={busy !== null}
          >
            <Trash2 /> {busy === "remove" ? "Removing…" : "Remove logo"}
          </Button>
        )}
        <span className="text-[12px] text-subtle">
          PNG or JPEG, up to 1 MB. A wide logo on a white or clear background
          prints best.
        </span>
      </div>
      {logoError && (
        <p role="alert" className="text-[12px] text-rose-700">
          {logoError}
        </p>
      )}

      <form onSubmit={save} className="space-y-3" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              htmlFor={`company-${f.key}`}
              optional
              error={errors[f.key]}
            >
              <Input
                id={`company-${f.key}`}
                type={f.type ?? "text"}
                value={values[f.key]}
                placeholder={f.placeholder}
                maxLength={f.max}
                disabled={busy === "save"}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [f.key]: e.target.value }))
                }
              />
            </Field>
          ))}
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={!changed.length || busy !== null}>
            {busy === "save" ? "Saving…" : "Save letterhead"}
          </Button>
        </div>
      </form>
    </section>
  );
}
