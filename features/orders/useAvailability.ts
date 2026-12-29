"use client";

import { api, describeApiError } from "@/lib/api";
import type { DayAvailability } from "@/lib/api-types";
import { useLoad, type LoadStatus } from "@/lib/use-load";

export interface Availability {
  status: LoadStatus;
  days: DayAvailability[];
  error: string | null;
  reload: () => void;
}

const DAYS_AHEAD = 60;

/** Free times for a location and set of tests, from the API: 60 business days, about 12 weeks, from today at the location. `excludeOrderId` leaves out that order's own hold, for moving it. */
export function useAvailability(
  locationId: string,
  testIds: string[],
  excludeOrderId?: string,
): Availability {
  const tests = testIds.join(",");
  const load = useLoad<DayAvailability[]>(
    locationId && tests
      ? `avail:${locationId}:${tests}:${excludeOrderId ?? ""}`
      : null,
    () =>
      api.get<DayAvailability[]>("scheduling/availability", {
        locationId,
        testIds: tests,
        days: DAYS_AHEAD,
        excludeOrderId,
      }),
  );
  return {
    status: load.status,
    days: load.data ?? [],
    error:
      load.status === "error"
        ? describeApiError(load.error, "Free times could not be loaded.")
        : null,
    reload: load.reload,
  };
}
