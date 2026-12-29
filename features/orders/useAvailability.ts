"use client";

import { api, describeApiError } from "@/lib/api";
import type { DayAvailability } from "@/lib/api-types";
import type { NoFreeTime } from "@/types/domain";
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

/** Why nothing is free there for these tests, and another location that has a time. Asked only when `ask` is set. */
export function useNoFreeTime(
  locationId: string,
  testIds: string[],
  ask: boolean,
) {
  const tests = testIds.join(",");
  return useLoad<NoFreeTime>(
    ask && locationId && tests ? `no-time:${locationId}:${tests}` : null,
    () =>
      api.get<NoFreeTime>("scheduling/no-free-time", {
        locationId,
        testIds: tests,
        days: DAYS_AHEAD,
      }),
  );
}
