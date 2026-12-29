"use client";

import { api, ApiError, describeApiError, listAll } from "@/lib/api";
import type { ApiOrder } from "@/lib/api-types";
import { useLoad } from "@/lib/use-load";
import type {
  DiagnosisReport,
  DocumentKind,
  Icd10Code,
  ISODate,
  MoveToTodayOptions,
  OrderSummary,
  PreparationHow,
  QuestionAnswer,
  RecordedValue,
  TestFinding,
} from "@/types/domain";

/** The fields the order form can send. The API checks them again; nothing here decides status or slots. */
export interface OrderInput {
  practiceId?: string;
  practiceLocationId: string;
  referringProviderId: string;
  patientId: string;
  diagoneLocationId: string;
  testIds: string[];
  diagnosisCodes: Icd10Code[];
  clinicalNote: string;
  insurancePaymentType: "insurance" | "self_pay";
  appointment?: { date: ISODate; windowId: string };
}

export const orderApi = {
  /** Saves a new draft. */
  create: (input: OrderInput) => api.post<ApiOrder>("orders", input),
  /** Saves changes to a draft. `version` makes the API refuse a save over someone else's change. */
  update: (id: string, version: number, input: Partial<OrderInput>) =>
    api.patch<ApiOrder>(`orders/${id}`, { ...input, version }),
  /** Places the hold and sets the order to `new`. */
  submit: (id: string) => api.post<ApiOrder>(`orders/${id}/submit`),
  cancel: (id: string, reason: string) =>
    api.post<ApiOrder>(`orders/${id}/cancel`, { reason }),
  /** Operations: insurer, payment type, amount and which tests are verified or denied. The API sets the status. */
  setInsurance: (id: string, details: InsuranceInput) =>
    api.put<ApiOrder>(`orders/${id}/insurance`, details),
  /** Operations: the patient agrees to pay for the open tests. */
  switchToSelfPay: (id: string) => api.post<ApiOrder>(`orders/${id}/self-pay`),
  /** Operations: the patient has been called. */
  setCallConfirmed: (id: string, value: boolean) =>
    api.put<ApiOrder>(`orders/${id}/call-confirmed`, { value }),
  /** Operations: technicians who are free then, at that location, and able to do every test. */
  eligibleTechnicians: (id: string) =>
    api.get<{
      date: ISODate;
      windowId: string;
      technicians: { id: string; name: string }[];
    }>(`orders/${id}/eligible-technicians`),
  /** Operations: assign the technician and confirm. */
  confirm: (id: string, technicianId: string) =>
    api.post<ApiOrder>(`orders/${id}/confirm`, { technicianId }),
  /** Operations: move the held time. The API releases the old time and resets the hold. */
  move: (id: string, pick: { date: ISODate; windowId: string }) =>
    api.post<ApiOrder>(`orders/${id}/move`, pick),
  /** Operations: who is free today, for a confirmed visit booked on another day. */
  moveToTodayOptions: (id: string) =>
    api.get<MoveToTodayOptions>(`orders/${id}/move-to-today`),
  /** Operations: the patient is here on another day. The visit stays confirmed and the patient call is kept. */
  moveToToday: (id: string, pick: { windowId: string; technicianId: string }) =>
    api.post<ApiOrder>(`orders/${id}/move-to-today`, pick),
  /** Records that the patient got the preparation instructions. It sends nothing. */
  markPreparationGiven: (id: string, how: PreparationHow) =>
    api.post<ApiOrder>(`orders/${id}/preparation-given`, { how }),
  /** Attaches a PDF, PNG or JPEG to the order. The API checks the file's content, not its name. */
  addDocument: (id: string, kind: DocumentKind, file: File) =>
    api.upload<ApiOrder>(`orders/${id}/documents`, file, { kind }),
  removeDocument: (id: string, docId: string) =>
    api.delete<ApiOrder>(`orders/${id}/documents/${docId}`),
  /** Doctor: saves the draft diagnosis. Only people who can diagnose get it back. */
  saveReport: (id: string, form: ReportInput | TestReportInput) =>
    api.put<ApiOrder>(`orders/${id}/report`, form),
  /** Doctor: signs and finalizes. The API checks the required fields, makes the PDF and takes the name from the account. */
  finalizeReport: (
    id: string,
    form: ReportInput | TestReportInput,
    signature: { signerName: string; signerRole: "doctor"; image: null },
  ) =>
    api.post<ApiOrder>(`orders/${id}/report/finalize`, {
      ...form,
      attested: true,
      signature,
    }),
  /** Doctor: returns performed tests to the technician, before signing. Their result is cleared. */
  sendBack: (id: string, orderTestIds: string[], reason: string) =>
    api.post<ApiOrder>(`orders/${id}/report/send-back`, {
      orderTestIds,
      reason,
    }),
  /** Referring doctor (L6): adds their own diagnosis once the lab's specialist has signed. The signed report does not change. */
  addDiagnosis: (id: string, text: string) =>
    api.post<ApiOrder>(`orders/${id}/report/diagnoses`, { text }),
  /** Technician: opens the session. The API sets `test_in_progress`. */
  start: (id: string) => api.post<ApiOrder>(`orders/${id}/start`),
  /** Technician: the patient did not come. */
  noShow: (id: string) => api.post<ApiOrder>(`orders/${id}/no-show`),
  /** Technician: saves the medical history answers and the drawn signatures. */
  saveHistory: (
    id: string,
    response: HistoryInput,
    signatures: SignatureInput[],
  ) =>
    api.put<ApiOrder>(`orders/${id}/medical-history`, { response, signatures }),
  /** Technician: the patient and technician signatures on the testing information. */
  saveTestingSignatures: (id: string, signatures: SignatureInput[]) =>
    api.put<ApiOrder>(`orders/${id}/testing-signatures`, { signatures }),
  /** Technician: performed or declined (a declination carries the reason and the patient's drawn signature). */
  setOutcome: (id: string, orderTestId: string, outcome: OutcomeInput) =>
    api.post<ApiOrder>(`orders/${id}/tests/${orderTestId}/outcome`, outcome),
  uploadResult: (id: string, orderTestId: string, file: File) =>
    api.upload<ApiOrder>(
      `orders/${id}/tests/${orderTestId}/result-files`,
      file,
    ),
  removeResult: (id: string, orderTestId: string, fileId: string) =>
    api.delete<ApiOrder>(
      `orders/${id}/tests/${orderTestId}/result-files/${fileId}`,
    ),
  /** Technician: the API checks everything again and moves the order to the doctor. */
  submitResults: (id: string) =>
    api.post<ApiOrder>(`orders/${id}/submit-results`, {}),
};

/** Where an order document is downloaded from. The browser sends its cookie; no token is in the address. */
export const documentUrl = (orderId: string, docId: string) =>
  `/api/data/orders/${orderId}/documents/${docId}/download`;

/** The patient's preparation sheet, made from the order each time it is opened. */
export const preparationUrl = (orderId: string) =>
  `/api/data/orders/${orderId}/preparation-sheet`;

/** Files go through the web server, which allows 4 MB a request. */
export const MAX_FILE_MB = 4;

/** Kinds a person can attach. The other kinds are made by the system and have no file to open yet. */
export const UPLOAD_KINDS: { kind: DocumentKind; label: string }[] = [
  { kind: "demographics", label: "Demographics" },
  { kind: "insurance_card", label: "Insurance card" },
  { kind: "hearing_test", label: "Hearing test" },
  { kind: "office_notes", label: "Office notes" },
  { kind: "referral", label: "Referral" },
];
export const isUploadedKind = (kind: DocumentKind) =>
  UPLOAD_KINDS.some((k) => k.kind === kind);
/** Documents with a stored file that opens: what people attach, and the signed report PDF. */
export const isOpenableKind = (kind: DocumentKind) =>
  isUploadedKind(kind) || kind === "final_report";

/** Where a result file is downloaded from. The browser sends its cookie; no token is in the address. */
export const resultFileUrl = (
  orderId: string,
  orderTestId: string,
  fileId: string,
) =>
  `/api/data/orders/${orderId}/tests/${orderTestId}/result-files/${fileId}/download`;

/** The diagnosis fields the doctor fills in. */
export type ReportInput = Pick<
  DiagnosisReport,
  | "medicalHistory"
  | "cstOption"
  | "cstImpression"
  | "cstResult"
  | "ctsibInterpretation"
  | "ctsibResult"
  | "tympInterpretation"
  | "tympResult"
  | "oaeInterpretation"
  | "abrInterpretation"
  | "abrResult"
  | "ovempResult"
  | "rightAmplitude"
  | "leftAmplitude"
  | "ecochgImpression"
  | "recommendation"
> & {
  /** The performed tests the fixed form has no field for. */
  findings: TestFinding[];
};

/** The same for an order on the per-test form. */
export type TestReportInput = Pick<
  DiagnosisReport,
  "medicalHistory" | "recommendation"
> &
  Partial<
    Pick<DiagnosisReport, "cstOption" | "cstImpression" | "cstResult">
  > & {
    findings: TestFinding[];
    /** The API refuses to save if the results were corrected after the page was opened. */
    correctionsSeen: number;
  };

export interface HistoryInput {
  questionSetId: string;
  questionSetVersion: number;
  answers: QuestionAnswer[];
}

export interface SignatureInput {
  signerName: string;
  signerRole: "patient" | "technician";
  /** The drawn signature, a PNG data URL. */
  image: string;
}

export type OutcomeInput =
  | {
      status: "performed";
      notes?: string;
      answers: QuestionAnswer[];
      values: Pick<RecordedValue, "valueId" | "side" | "value">[];
    }
  | {
      status: "declined";
      notes?: string;
      declination: {
        reason: string;
        explanation: string;
        signature: SignatureInput;
      };
    };

export interface InsuranceInput {
  provider: string;
  paymentType: "insurance" | "self_pay";
  testCode: string;
  /** Total owed, in cents. */
  amountOwed: number;
  verifiedTestIds: string[];
  deniedTestIds: string[];
}

/** Every order the signed-in user may see, newest first, with only what a list shows. The API applies the scope. */
export function useOrders() {
  const load = useLoad<OrderSummary[]>("orders", () =>
    listAll<OrderSummary>("orders"),
  );
  return {
    status: load.status,
    orders: load.data ?? [],
    error:
      load.status === "error"
        ? describeApiError(load.error, "The orders could not be loaded.")
        : null,
    reload: load.reload,
  };
}

/** One order. A 404 means it does not exist or is outside the user's access; both show as not found. */
export function useOrder(id: string | undefined) {
  const load = useLoad<ApiOrder>(id ? `order:${id}` : null, () =>
    api.get<ApiOrder>(`orders/${id}`),
  );
  const notFound = load.error instanceof ApiError && load.error.status === 404;
  return {
    status: (load.status === "error" && notFound ? "notfound" : load.status) as
      "idle" | "loading" | "ready" | "error" | "notfound",
    order: load.data ?? null,
    error:
      load.status === "error"
        ? describeApiError(load.error, "The order could not be loaded.")
        : null,
    reload: load.reload,
    setOrder: load.mutate,
  };
}
