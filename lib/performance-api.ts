import { api } from "@/lib/api";
import type { CompanyPerformance, PerformanceDays } from "@/types/domain";

/** The owner's dashboard figures (OP1). The API refuses every other role. */
export const performanceApi = {
  get: (days: PerformanceDays) =>
    api.get<CompanyPerformance>(`company/performance?days=${days}`),
};
