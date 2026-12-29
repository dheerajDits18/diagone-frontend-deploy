"use client";

import * as React from "react";
import { ImageIcon, ImageUp, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import type { CompanyContact } from "@/lib/admin-api";
import type { CompanyProfile } from "@/types/domain";
import { describeCompanyError } from "./company-ui";

const MAX_LOGO_BYTES = 1024 * 1024;
const PHONE = /^[0-9()+\-. ]*(?:(?:x|ext\.?) ?[0-9]+)?$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const CONTACT_FIELDS: {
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

/** Logo files the API takes: PNG or JPEG, up to 1 MB. Null when the file is fine. */
export function logoFileError(file: File): string | null {
  if (!["image/png", "image/jpeg"].includes(file.type))
    return "Choose a PNG or JPEG image.";
  if (file.size > MAX_LOGO_BYTES) return "The logo can be up to 1 MB.";
  return null;
}

export function contactErrors(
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

const contactOf = (c: CompanyProfile): CompanyContact => ({
  phone: c.phone,
  fax: c.fax,
  email: c.email,
  website: c.website,
});

/** Where the profile is saved: the Super Admin's /admin/companies/:id, or the owner's own /company. */
export interface ProfileActions<T extends CompanyProfile> {
  update: (body: Partial<CompanyContact> & { version: number }) => Promise<T>;
  uploadLogo: (file: File) => Promise<T>;
  removeLogo: () => Promise<T>;
  logoSrc: (version: number) => string;
}

/**
 * A company's logo and contact details, which head its signed report PDFs (P3, SA13). Shows the logo on
 * its own, not a mock of the whole report header. Reports already signed keep what they were made with.
 */
export function CompanyProfileEditor<T extends CompanyProfile>({
  company,
  actions,
  onSaved,
  onConflict,
}: {
  company: T;
  actions: ProfileActions<T>;
  onSaved: (c: T) => void;
  onConflict: () => Promise<void>;
}) {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <LogoSection company={company} actions={actions} onSaved={onSaved} />
      <ContactSection
        company={company}
        actions={actions}
        onSaved={onSaved}
        onConflict={onConflict}
      />
    </div>
  );
}

function LogoSection<T extends CompanyProfile>({
  company,
  actions,
  onSaved,
}: {
  company: T;
  actions: ProfileActions<T>;
  onSaved: (c: T) => void;
}) {
  const [busy, setBusy] = React.useState<null | "upload" | "remove">(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const upload = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    const refused = logoFileError(file);
    setError(refused);
    if (refused) return;
    setBusy("upload");
    try {
      onSaved(await actions.uploadLogo(file));
      toast.success("Company logo uploaded.");
    } catch (reason) {
      setError(describeCompanyError(reason));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("remove");
    setError(null);
    try {
      onSaved(await actions.removeLogo());
      toast.success("Company logo removed.");
    } catch (reason) {
      setError(describeCompanyError(reason));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-4 rounded-card border border-line-soft bg-surface shadow-card p-4">
      <div>
        <h3 className="text-[14px] font-semibold text-ink">Logo</h3>
      </div>

      <div className="flex flex-wrap items-center gap-5">
        <div
          className="grid h-28 w-60 shrink-0 place-items-center rounded-md theme-light border border-hairline bg-white p-3"
          aria-label="Logo preview"
        >
          {company.hasLogo ? (
            // A proxied API image: next/image would need the proxy listed as a remote pattern.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={actions.logoSrc(company.version)}
              alt={`${company.name} logo`}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-center text-subtle">
              <ImageIcon className="size-6" aria-hidden />
              <span className="text-[12px]">No logo yet</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              id={`company-logo-${company.id}`}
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
          </div>
          <p className="text-[12px] text-subtle">PNG or JPEG, up to 1 MB</p>
          {error && (
            <p role="alert" className="text-[12px] text-rose-700">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function ContactSection<T extends CompanyProfile>({
  company,
  actions,
  onSaved,
  onConflict,
}: {
  company: T;
  actions: ProfileActions<T>;
  onSaved: (c: T) => void;
  onConflict: () => Promise<void>;
}) {
  const [values, setValues] = React.useState<CompanyContact>(() =>
    contactOf(company),
  );
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof CompanyContact, string>>
  >({});
  const [busy, setBusy] = React.useState(false);

  // Take the saved values when the company changes elsewhere (a reload after a conflict). A logo
  // change also moves the version; the fields then match what was saved, so nothing typed is lost
  // unless the saved values really changed.
  const saved = contactOf(company);
  const savedKey = `${company.id}:${CONTACT_FIELDS.map((f) => saved[f.key]).join("\u0000")}`;
  const [seen, setSeen] = React.useState(savedKey);
  if (seen !== savedKey) {
    setSeen(savedKey);
    setValues(saved);
  }

  const changed = CONTACT_FIELDS.map((f) => f.key).filter(
    (k) => values[k].trim() !== saved[k],
  );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = contactErrors(values);
    setErrors(found);
    if (Object.keys(found).length || !changed.length) return;
    setBusy(true);
    try {
      const body: Partial<CompanyContact> = {};
      for (const k of changed) body[k] = values[k].trim();
      onSaved(await actions.update({ ...body, version: company.version }));
      toast.success("Contact details saved.");
    } catch (reason) {
      // The API client has already toasted the failure.
      if (reason instanceof ApiError && reason.code === "VERSION_CONFLICT")
        void onConflict();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-card border border-line-soft bg-surface shadow-card p-4">
      <div>
        <h3 className="text-[14px] font-semibold text-ink">Contact details</h3>
      </div>
      <form onSubmit={save} className="space-y-3" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          {CONTACT_FIELDS.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              htmlFor={`company-${company.id}-${f.key}`}
              optional
              error={errors[f.key]}
            >
              <Input
                id={`company-${company.id}-${f.key}`}
                type={f.type ?? "text"}
                value={values[f.key]}
                placeholder={f.placeholder}
                maxLength={f.max}
                disabled={busy}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [f.key]: e.target.value }))
                }
              />
            </Field>
          ))}
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={!changed.length || busy}>
            {busy ? "Saving…" : "Save contact details"}
          </Button>
        </div>
      </form>
    </section>
  );
}
