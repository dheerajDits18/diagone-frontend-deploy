import { api } from "@/lib/api";
import type {
  AuditEvent,
  DeadlineRules,
  DeadlineSettings,
} from "@/types/domain";

/**
 * The company owner's deadlines, closed days and location time zones. The API refuses every other role,
 * including a custom role with the same permissions. Each change returns the whole settings again.
 */
export const deadlinesApi = {
  settings: () => api.get<DeadlineSettings>("company/deadlines"),
  save: (body: DeadlineRules & { version: number }) =>
    api.put<DeadlineSettings>("company/deadlines", body),
  /** Refused with CLOSED_DAY_HAS_VISITS (details.visits) until `confirmVisits` is sent. */
  closeDay: (body: { date: string; reason: string; confirmVisits?: true }) =>
    api.post<DeadlineSettings>("company/deadlines/closed-days", body),
  reopenDay: (id: string) =>
    api.delete<DeadlineSettings>(`company/deadlines/closed-days/${id}`),
  setTimeZone: (locationId: string, timeZone: string) =>
    api.put<DeadlineSettings>(
      `company/deadlines/locations/${locationId}/time-zone`,
      { timeZone },
    ),
  history: (limit: number) =>
    api.list<AuditEvent>("company/deadlines/history", { limit }),
};
