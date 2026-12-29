import { api, listAll } from "@/lib/api";
import type {
  CompanyTest,
  CompanyTestSummary,
  HistoryQuestions,
  Question,
  ReportSettings,
  TestContent,
} from "@/types/domain";

/**
 * The signed-in user's own company's tests, medical history questions and report settings (TB4). Only a
 * role holding `test:manage` may call these. `savedAt` names the draft the user has open: the API
 * answers VERSION_CONFLICT when someone else has saved another one since.
 */
export const testBuilderApi = {
  tests: () => listAll<CompanyTestSummary>("company/tests"),
  test: (id: string) => api.get<CompanyTest>(`company/tests/${id}`),
  addTest: (body: { code: string; name: string }) =>
    api.post<CompanyTest>("company/tests", body),
  turn: (id: string, isOn: boolean) =>
    api.patch<CompanyTest>(`company/tests/${id}`, { isOn }),
  saveDraft: (id: string, content: TestContent, savedAt: string | null) =>
    api.put<CompanyTest>(`company/tests/${id}/draft`, { ...content, savedAt }),
  publish: (id: string, savedAt: string) =>
    api.post<CompanyTest>(`company/tests/${id}/publish`, { savedAt }),
  /** The report as a PDF with made-up data. Saves nothing. */
  reportPreview: (id: string, content: TestContent) =>
    api.post<Blob>(`company/tests/${id}/report-preview`, content),
  /** PNG or JPEG, up to 1 MB. */
  addReportImage: (file: File) =>
    api.upload<{ id: string }>("company/report-images", file),
  reportImageUrl: (id: string) =>
    `/api/data/company/report-images/${encodeURIComponent(id)}`,
  /** Replaces both lists. Prices are in cents. */
  setAvailability: (
    id: string,
    body: {
      clinics: { practiceId: string; price: number }[];
      technicianIds: string[];
    },
  ) => api.put<CompanyTest>(`company/tests/${id}/availability`, body),

  history: () => api.get<HistoryQuestions>("company/history-questions"),
  saveHistoryDraft: (questions: Question[], savedAt: string | null) =>
    api.put<HistoryQuestions>("company/history-questions/draft", {
      questions,
      savedAt,
    }),
  publishHistory: (savedAt: string) =>
    api.post<HistoryQuestions>("company/history-questions/publish", {
      savedAt,
    }),

  reportSettings: () => api.get<ReportSettings>("company/report-settings"),
  setReportSettings: (body: ReportSettings) =>
    api.patch<ReportSettings>("company/report-settings", body),
};
