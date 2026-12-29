"use client";

import * as React from "react";
import {
  AtSign,
  Globe,
  ImagePlus,
  ImageUp,
  Loader2,
  Lock,
  Phone,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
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
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: "phone",
    icon: Phone,
    label: "Main phone",
    placeholder: "(512) 555-0100",
    type: "tel",
    max: 40,
  },
  {
    key: "fax",
    icon: Printer,
    label: "Fax",
    placeholder: "(512) 555-0101",
    type: "tel",
    max: 40,
  },
  {
    key: "email",
    icon: AtSign,
    label: "Support email",
    placeholder: "support@example.com",
    type: "email",
    max: 254,
  },
  {
    key: "website",
    icon: Globe,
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
 * A company's name, logo and contact details in one card: what heads its signed report PDFs (P3, SA13).
 * Shows the logo on its own, not a mock of the whole report header. Reports already signed keep what
 * they were made with. `nameNote` shows the name, read-only, with that line under it (the owner's page);
 * the Super Admin's page already has the name in its header.
 */
export function CompanyProfileEditor<T extends CompanyProfile>({
  company,
  actions,
  onSaved,
  onConflict,
  nameNote,
}: {
  company: T;
  actions: ProfileActions<T>;
  onSaved: (c: T) => void;
  onConflict: () => Promise<void>;
  nameNote?: React.ReactNode;
}) {
  return (
    <ContactSection
      company={company}
      actions={actions}
      onSaved={onSaved}
      onConflict={onConflict}
      header={
        <LogoPanel company={company} actions={actions} onSaved={onSaved}>
          {nameNote === undefined ? (
            <>
              <h3 className="text-lg font-bold text-ink">Company letterhead</h3>
              <p className="mt-0.5 text-[13px] text-subtle">
                The logo and contact details that head signed reports.
              </p>
            </>
          ) : (
            <>
              <h3 className="truncate text-xl font-bold text-ink">
                {company.name}
              </h3>
              <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-subtle">
                <Lock className="size-3.5 shrink-0" aria-hidden />
                {nameNote}
              </p>
            </>
          )}
        </LogoPanel>
      }
    />
  );
}

function LogoPanel<T extends CompanyProfile>({
  company,
  actions,
  onSaved,
  children,
}: {
  company: T;
  actions: ProfileActions<T>;
  onSaved: (c: T) => void;
  children: React.ReactNode;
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

  const pick = () => fileRef.current?.click();

  const ICON_BTN =
    "grid size-8 place-items-center rounded-full border border-hairline bg-surface shadow-card outline-none transition focus-visible:ring-[0.2rem] focus-visible:ring-primary/25 disabled:opacity-60 [&_svg]:size-4";

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-6 pt-6">
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg"
        className="sr-only"
        id={`company-logo-${company.id}`}
        onChange={(e) => void upload(e.target.files?.[0])}
        disabled={busy !== null}
        tabIndex={-1}
      />
      <div className="relative shrink-0">
        {company.hasLogo ? (
          <div
            className="theme-light size-28 overflow-hidden rounded-card border border-hairline bg-white shadow-card ring-4 ring-primary-soft"
            aria-label="Logo preview"
          >
            {/* A proxied API image: next/image would need the proxy listed as a remote pattern. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={actions.logoSrc(company.version)}
              alt={`${company.name} logo`}
              className="block h-full w-full object-cover"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={pick}
            disabled={busy !== null}
            className="flex size-28 flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-field bg-surface-2 text-center outline-none transition hover:border-primary hover:bg-primary-soft focus-visible:ring-[0.2rem] focus-visible:ring-primary/25"
          >
            {busy === "upload" ? (
              <Loader2
                className="size-5 text-primary-text motion-safe:animate-spin"
                aria-hidden
              />
            ) : (
              <ImagePlus className="size-5 text-primary-text" aria-hidden />
            )}
            <span className="text-[12.5px] font-semibold text-ink">
              {busy === "upload" ? "Uploading…" : "Upload logo"}
            </span>
            <span className="text-[10.5px] leading-3 text-subtle">
              PNG or JPEG
              <br />
              up to 1 MB
            </span>
          </button>
        )}
        {company.hasLogo && (
          <div className="absolute -bottom-2 -right-3 flex gap-1">
            <Tooltip content="Replace logo (PNG or JPEG, up to 1 MB)">
              <button
                type="button"
                onClick={pick}
                disabled={busy !== null}
                aria-label="Replace logo"
                className={cn(
                  ICON_BTN,
                  "text-primary-text hover:border-primary hover:bg-primary hover:text-white",
                )}
              >
                {busy === "upload" ? (
                  <Loader2 className="motion-safe:animate-spin" aria-hidden />
                ) : (
                  <ImageUp aria-hidden />
                )}
              </button>
            </Tooltip>
            <Tooltip content="Remove logo">
              <button
                type="button"
                onClick={remove}
                disabled={busy !== null}
                aria-label="Remove logo"
                className={cn(
                  ICON_BTN,
                  "text-danger-text hover:border-danger hover:bg-danger hover:text-white",
                )}
              >
                {busy === "remove" ? (
                  <Loader2 className="motion-safe:animate-spin" aria-hidden />
                ) : (
                  <Trash2 aria-hidden />
                )}
              </button>
            </Tooltip>
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 pb-1">{children}</div>
      {error && (
        <p role="alert" className="w-full text-[12px] text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}

function ContactSection<T extends CompanyProfile>({
  company,
  actions,
  onSaved,
  onConflict,
  header,
}: {
  company: T;
  actions: ProfileActions<T>;
  onSaved: (c: T) => void;
  onConflict: () => Promise<void>;
  header: React.ReactNode;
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

  const formId = `company-${company.id}-contact`;

  return (
    <section className="overflow-hidden rounded-card border border-line-soft bg-surface shadow-card">
      {header}
      <div className="mx-6 mt-6 border-t border-line-soft pt-5 pb-6">
        <div className="mb-4">
          <h4 className="text-[15px] font-semibold text-ink">
            Contact details
          </h4>
          <p className="mt-0.5 text-[13px] text-subtle">
            Printed on report headers so clinics know how to reach you.
          </p>
        </div>
        <form id={formId} onSubmit={save} noValidate>
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            {CONTACT_FIELDS.map((f) => {
              const id = `company-${company.id}-${f.key}`;
              const Icon = f.icon;
              return (
                <Field
                  key={f.key}
                  label={f.label}
                  htmlFor={id}
                  optional
                  error={errors[f.key]}
                >
                  <div className="relative">
                    <Icon
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle"
                      aria-hidden
                    />
                    <Input
                      id={id}
                      type={f.type ?? "text"}
                      value={values[f.key]}
                      placeholder={f.placeholder}
                      maxLength={f.max}
                      disabled={busy}
                      invalid={!!errors[f.key]}
                      aria-describedby={
                        errors[f.key] ? `${id}-error` : undefined
                      }
                      className="pl-9"
                      onChange={(e) =>
                        setValues((v) => ({ ...v, [f.key]: e.target.value }))
                      }
                    />
                  </div>
                </Field>
              );
            })}
          </div>
        </form>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft bg-surface-2 px-6 py-3">
        <p className="flex items-center gap-2 text-[12.5px] text-subtle">
          <span
            className={cn(
              "size-2 rounded-full",
              changed.length ? "bg-warn" : "bg-ok",
            )}
            aria-hidden
          />
          {changed.length
            ? `${changed.length} unsaved ${changed.length === 1 ? "change" : "changes"}`
            : "No unsaved changes"}
        </p>
        <div className="flex items-center gap-2">
          {changed.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setValues(saved);
                setErrors({});
              }}
            >
              <RotateCcw /> Discard
            </Button>
          )}
          <Button
            type="submit"
            form={formId}
            disabled={!changed.length || busy}
          >
            {busy ? "Saving…" : "Save contact details"}
          </Button>
        </div>
      </footer>
    </section>
  );
}
