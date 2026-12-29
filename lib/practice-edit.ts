import type { Address, Patient, Practice } from "@/types/domain";

/** What a clinic may change. Status and billing are the company's (the API answers 403). */
const EDITABLE = [
  "name",
  "specialty",
  "phone",
  "fax",
  "reportEmail",
  "website",
  "ptan",
  "taxId",
  "billingAddress",
  "color",
  "workingHours",
] as const;

/** What only the company (`practice:admin`) may change as well. */
const ADMIN_EDITABLE = [
  ...EDITABLE,
  "status",
  "billingType",
  "requiresTwoFactor",
  "transactionId",
] as const;

type Editable = (typeof ADMIN_EDITABLE)[number];
/** null clears an optional field. */
export type PracticePatch = { [K in Editable]?: Practice[K] | null };

const isBlankAddress = (a?: Address) =>
  !a || (!a.line1.trim() && !a.city.trim() && !a.zip.trim());

/** An address is saved whole or not at all. */
export function addressError(a?: Address): string | null {
  if (!a || isBlankAddress(a)) return null;
  return a.line1.trim() &&
    a.city.trim() &&
    /^[A-Z]{2}$/.test(a.state) &&
    /^\d{5}(-\d{4})?$/.test(a.zip)
    ? null
    : "Enter the street, city, two-letter state and ZIP code, or clear them all.";
}

/**
 * Only what changed, so a save never writes over a field someone else changed.
 * `admin` adds the fields only the company may change.
 */
export function practicePatch(
  before: Practice,
  after: Practice,
  admin = false,
): PracticePatch {
  const value = (p: Practice, key: Editable) => {
    if (key === "billingAddress" && isBlankAddress(p.billingAddress))
      return null;
    const v = p[key];
    return typeof v === "string" ? v.trim() || null : (v ?? null);
  };
  const keys: readonly Editable[] = admin ? ADMIN_EDITABLE : EDITABLE;
  return Object.fromEntries(
    keys
      .filter(
        (k) =>
          JSON.stringify(value(before, k)) !== JSON.stringify(value(after, k)),
      )
      .map((k) => [k, value(after, k)]),
  );
}

/** Only the patient fields that changed. */
export function patientPatch(
  before: Patient,
  after: Omit<Patient, "id" | "mrn">,
): Partial<Patient> {
  return Object.fromEntries(
    Object.entries(after).filter(
      ([k, v]) =>
        k !== "practiceId" &&
        JSON.stringify(v) !== JSON.stringify(before[k as keyof Patient]),
    ),
  );
}

/** The API needs these two, although the shared patient form calls them optional. */
export function patientContactError(p: Partial<Patient>): string | null {
  if (p.email !== undefined && !p.email.trim())
    return "Enter the patient's email address.";
  if (p.address && !/^\d{5}(-\d{4})?$/.test(p.address.zip))
    return "Enter the patient's 5-digit ZIP code.";
  return null;
}
