"use client";

import { api, describeApiError } from "@/lib/api";
import { useLoad } from "@/lib/use-load";
import type { CalendarSession, CapacityDay, ISODate } from "@/types/domain";

/**
 * Booked and held sessions between two dates. The API applies the caller's scope: clinic staff get
 * their practice's sessions, technicians their own, operations the whole company.
 */
export function useCalendar(range: { from: ISODate; to: ISODate } | null) {
  const load = useLoad<CalendarSession[]>(
    range ? `calendar:${range.from}:${range.to}` : null,
    () =>
      api.get<CalendarSession[]>("scheduling/calendar", {
        from: range!.from,
        to: range!.to,
      }),
  );
  return {
    status: load.status,
    sessions: load.data ?? [],
    error:
      load.status === "error"
        ? describeApiError(load.error, "The schedule could not be loaded.")
        : null,
    reload: load.reload,
  };
}

/** Operations: capacity, booked and free sessions per business day, location and window. */
export function useCapacity(range: { from: ISODate; to: ISODate } | null) {
  const load = useLoad<CapacityDay[]>(
    range ? `capacity:${range.from}:${range.to}` : null,
    () =>
      api.get<CapacityDay[]>("scheduling/capacity", {
        from: range!.from,
        to: range!.to,
      }),
  );
  return {
    status: load.status,
    days: load.data ?? [],
    error:
      load.status === "error"
        ? describeApiError(load.error, "Open times could not be loaded.")
        : null,
    reload: load.reload,
  };
}
