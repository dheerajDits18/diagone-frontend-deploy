"use client";

import * as React from "react";
import { api, describeApiError, listAll } from "@/lib/api";
import type { ApiOrder } from "@/lib/api-types";
import type { Icd10Code, ISODate } from "@/types/domain";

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
  update: (id: string, version: number, input: Partial<OrderInput>) => api.patch<ApiOrder>(`orders/${id}`, { ...input, version }),
  /** Places the hold and sets the order to `new`. */
  submit: (id: string) => api.post<ApiOrder>(`orders/${id}/submit`),
  cancel: (id: string, reason: string) => api.post<ApiOrder>(`orders/${id}/cancel`, { reason }),
};

type LoadStatus = "loading" | "ready" | "error";

/** Every order the signed-in user may see, newest first. The API applies the scope. */
export function useOrders() {
  const [state, setState] = React.useState<{ status: LoadStatus; orders: ApiOrder[]; error: string | null }>({ status: "loading", orders: [], error: null });
  const [attempt, setAttempt] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, status: "loading", error: null }));
    listAll<ApiOrder>("orders")
      .then((orders) => active && setState({ status: "ready", orders, error: null }))
      .catch((reason: unknown) => active && setState({ status: "error", orders: [], error: describeApiError(reason, "The orders could not be loaded.") }));
    return () => {
      active = false;
    };
  }, [attempt]);
  return { ...state, reload: React.useCallback(() => setAttempt((n) => n + 1), []) };
}

/** One order. A 404 means it does not exist or is outside the user's access; both show as not found. */
export function useOrder(id: string | undefined) {
  const [state, setState] = React.useState<{ status: LoadStatus | "notfound"; order: ApiOrder | null; error: string | null }>({ status: "loading", order: null, error: null });
  const [attempt, setAttempt] = React.useState(0);
  React.useEffect(() => {
    if (!id) return;
    let active = true;
    setState((s) => ({ ...s, status: "loading", error: null }));
    api
      .get<ApiOrder>(`orders/${id}`)
      .then((order) => active && setState({ status: "ready", order, error: null }))
      .catch((reason: unknown) => {
        if (!active) return;
        const notFound = typeof reason === "object" && reason !== null && "status" in reason && (reason as { status: number }).status === 404;
        setState({ status: notFound ? "notfound" : "error", order: null, error: describeApiError(reason, "The order could not be loaded.") });
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);
  return { ...state, reload: React.useCallback(() => setAttempt((n) => n + 1), []), setOrder: (order: ApiOrder) => setState({ status: "ready", order, error: null }) };
}
