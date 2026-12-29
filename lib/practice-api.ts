import { api } from "@/lib/api";
import type { PracticePatch } from "@/lib/practice-edit";
import type {
  Patient,
  Practice,
  PracticeContact,
  PracticeLocation,
  ReferringProvider,
} from "@/types/domain";

const at = (id: string, rest = "") =>
  `practices/${encodeURIComponent(id)}${rest}`;

/** The clinic's own practice (`practice:manage`). Each change to it returns the whole practice. */
export const practiceApi = {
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
