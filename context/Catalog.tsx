"use client";

import * as React from "react";
import type { DiagoneLocation, Order, Patient, Practice, ReferringProvider, Technician, TestType, TimeWindow } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { api, describeApiError, listAll } from "@/lib/api";
import type { Reference } from "@/lib/api-types";

/**
 * Live catalogs for the order screens: tests, locations, ICD-10 codes and time windows from
 * GET /reference, plus the practices, providers and patients the signed-in user may see.
 * It reloads when the signed-in user changes and is emptied on sign-out, so one user's
 * patients never show for the next.
 */
export type CatalogStatus = "idle" | "loading" | "ready" | "error";

interface CatalogState {
  status: CatalogStatus;
  error: string | null;
  reference: Reference | null;
  practices: Practice[];
  providers: ReferringProvider[];
  patients: Patient[];
}

export interface Catalog extends CatalogState {
  reload: () => void;
  /** Adds a patient the API has just created, so it shows without another load. */
  addPatient: (patient: Patient) => void;
  practice: (id: string) => Practice | undefined;
  provider: (id: string) => ReferringProvider | undefined;
  patient: (id: string) => Patient | undefined;
  location: (id: string) => DiagoneLocation | undefined;
  technician: (id?: string) => Technician | undefined;
  test: (id: string) => TestType | undefined;
  window: (id?: string) => TimeWindow | undefined;
  patientOf: (order: Order) => Patient | undefined;
}

const EMPTY: CatalogState = { status: "idle", error: null, reference: null, practices: [], providers: [], patients: [] };
const Ctx = React.createContext<Catalog | null>(null);

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { apiAuthenticated, roleKey, isImpersonating } = useAuth();
  const [state, setState] = React.useState<CatalogState>(EMPTY);
  const [attempt, setAttempt] = React.useState(0);
  const reload = React.useCallback(() => setAttempt((n) => n + 1), []);

  React.useEffect(() => {
    if (!apiAuthenticated) {
      setState(EMPTY);
      return;
    }
    let active = true;
    setState((s) => ({ ...s, status: "loading", error: null }));
    // The reference call goes first: if the token has expired it is refreshed once here,
    // and the other calls then reuse the new token without racing each other.
    api
      .get<Reference>("reference")
      .then(async (reference) => {
        const [practices, providers, patients] = await Promise.all([
          api.get<Practice[]>("practices"),
          api.get<ReferringProvider[]>("providers"),
          listAll<Patient>("patients"),
        ]);
        if (active) setState({ status: "ready", error: null, reference, practices, providers, patients });
      })
      .catch((reason: unknown) => {
        if (active) setState({ ...EMPTY, status: "error", error: describeApiError(reason, "The order data could not be loaded.") });
      });
    return () => {
      active = false;
    };
  }, [apiAuthenticated, roleKey, isImpersonating, attempt]);

  const value = React.useMemo<Catalog>(() => {
    const ref = state.reference;
    return {
      ...state,
      reload,
      addPatient: (patient) => setState((s) => ({ ...s, patients: [patient, ...s.patients.filter((p) => p.id !== patient.id)] })),
      practice: (id) => state.practices.find((p) => p.id === id),
      provider: (id) => state.providers.find((p) => p.id === id),
      patient: (id) => state.patients.find((p) => p.id === id),
      location: (id) => ref?.diagoneLocations.find((l) => l.id === id),
      technician: (id) => ref?.technicians.find((t) => t.id === id),
      test: (id) => ref?.testCatalog.find((t) => t.id === id),
      window: (id) => ref?.timeWindows.find((w) => w.id === id),
      patientOf: (order) => state.patients.find((p) => p.id === order.patientId),
    };
  }, [state, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog(): Catalog {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useCatalog must be used inside CatalogProvider");
  return ctx;
}
