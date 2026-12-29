import { api } from "@/lib/api";
import type { PracticePatch } from "@/lib/practice-edit";
import type {
  BundleRule,
  PanelEntry,
  Patient,
  Practice,
  PracticeContact,
  PracticeLocation,
  ReferringProvider,
} from "@/types/domain";

/** What `POST /practices` takes. The API sets status, billing, hours and the panel when left out. */
export type NewPractice = Pick<
  Practice,
  "name" | "specialty" | "phone" | "fax" | "reportEmail" | "color"
>;

const at = (id: string, rest = "") =>
  `practices/${encodeURIComponent(id)}${rest}`;

/**
 * Practices: a clinic's own (`practice:manage`) or any of the company's (`practice:admin`).
 * Each change returns the whole practice.
 */
export const practiceApi = {
  /** A company adds a practice (`practice:admin`). */
  create: (practice: NewPractice) => api.post<Practice>("practices", practice),
  update: (id: string, patch: PracticePatch) =>
    api.patch<Practice>(at(id), patch),
  addLocation: (id: string, location: Omit<PracticeLocation, "id">) =>
    api.post<Practice>(at(id, "/locations"), location),
  /** Adds a contact, or changes one when it has an ID. */
  saveContact: (id: string, { id: contactId, ...contact }: PracticeContact) =>
    api.post<Practice>(
      at(id, "/contacts"),
      contactId ? { id: contactId, ...contact } : contact,
    ),
  addDocument: (id: string, file: File) =>
    api.upload<Practice>(at(id, "/documents"), file, { kind: "referral" }),
  /** Price and panel settings for one test (`practice:admin`). Price is in cents. */
  updatePanel: (
    id: string,
    testId: string,
    patch: Partial<Omit<PanelEntry, "testId">>,
  ) =>
    api.patch<Practice>(at(id, `/panel/${encodeURIComponent(testId)}`), patch),
  addBundle: (id: string, bundle: Omit<BundleRule, "id">) =>
    api.post<Practice>(at(id, "/bundles"), bundle),
  removeBundle: (id: string, bundleId: string) =>
    api.delete<Practice>(at(id, `/bundles/${encodeURIComponent(bundleId)}`)),
  addProvider: (provider: Omit<ReferringProvider, "id">) =>
    api.post<ReferringProvider>("providers", {
      ...provider,
      email: provider.email || undefined,
      phone: provider.phone || undefined,
    }),
  addPatient: (patient: Omit<Patient, "id" | "mrn">) =>
    api.post<Patient>("patients", patient),
  updatePatient: (id: string, patch: Partial<Patient>) =>
    api.patch<Patient>(`patients/${encodeURIComponent(id)}`, patch),
};

export const practiceDocumentUrl = (practiceId: string, docId: string) =>
  `/api/data/practices/${practiceId}/documents/${docId}/download`;
