"use client";

import * as React from "react";
import type {
  DiagoneLocation,
  Order,
  Patient,
  Practice,
  ReferringProvider,
  Technician,
  TestType,
  TimeWindow,
} from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { api, describeApiError, listAll } from "@/lib/api";
import { useLoad, type LoadStatus } from "@/lib/use-load";
import type { Reference } from "@/lib/api-types";

/**
 * Live catalogs for the order screens: tests, locations, ICD-10 codes and time windows from
 * GET /reference, plus the practices, providers and patients the signed-in user may see.
 * It reloads when the signed-in user changes and is emptied on sign-out, so one user's
 * patients never show for the next.
 */
export type CatalogStatus = LoadStatus;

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
  /** Puts in (or adds) a practice or provider the API has just saved, so every screen shows it. */
  putPractice: (practice: Practice) => void;
  putProvider: (provider: ReferringProvider) => void;
  /** Swaps in a location the API has just changed, so screens update without another load. */
  updateLocation: (location: DiagoneLocation) => void;
  practice: (id: string) => Practice | undefined;
  provider: (id: string) => ReferringProvider | undefined;
  patient: (id: string) => Patient | undefined;
  location: (id: string) => DiagoneLocation | undefined;
  technician: (id?: string) => Technician | undefined;
  test: (id: string) => TestType | undefined;
  window: (id?: string) => TimeWindow | undefined;
  patientOf: (order: Pick<Order, "patientId">) => Patient | undefined;
}

const Ctx = React.createContext<Catalog | null>(null);

interface Loaded {
  reference: Reference;
  practices: Practice[];
  providers: ReferringProvider[];
  patients: Patient[];
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { apiAuthenticated, roleKey, isImpersonating, isSuperAdmin } =
    useAuth();
  // The key changes with the signed-in user, so one user's patients never show for the next.
  // A Super Admin sees no company's data (the API answers 403), so the platform view loads none of it.
  const load = useLoad<Loaded>(
    apiAuthenticated && !isSuperAdmin
      ? `catalog:${roleKey}:${isImpersonating}`
      : null,
    async () => {
      // The reference call goes first: if the token has expired it is refreshed once here,
      // and the other calls then reuse the new token without racing each other.
      const reference = await api.get<Reference>("reference");
      const [practices, providers, patients] = await Promise.all([
        listAll<Practice>("practices"),
        listAll<ReferringProvider>("providers"),
        listAll<Patient>("patients"),
      ]);
      return { reference, practices, providers, patients };
    },
  );
  const { data, mutate } = load;

  const value = React.useMemo<Catalog>(() => {
    const ref = data?.reference ?? null;
    const patients = data?.patients ?? [];
    return {
      status: load.status,
      error:
        load.status === "error"
          ? describeApiError(load.error, "The order data could not be loaded.")
          : null,
      reference: ref,
      practices: data?.practices ?? [],
      providers: data?.providers ?? [],
      patients,
      reload: load.reload,
      addPatient: (patient) =>
        data &&
        mutate({
          ...data,
          patients: [
            patient,
            ...data.patients.filter((p) => p.id !== patient.id),
          ],
        }),
      putPractice: (practice) =>
        data &&
        mutate({
          ...data,
          practices: data.practices.some((p) => p.id === practice.id)
            ? data.practices.map((p) => (p.id === practice.id ? practice : p))
            : [...data.practices, practice],
        }),
      putProvider: (provider) =>
        data &&
        mutate({
          ...data,
          providers: [
            ...data.providers.filter((p) => p.id !== provider.id),
            provider,
          ],
        }),
      updateLocation: (location) =>
        data &&
        mutate({
          ...data,
          reference: {
            ...data.reference,
            diagoneLocations: data.reference.diagoneLocations.map((l) =>
              l.id === location.id ? { ...l, ...location } : l,
            ),
          },
        }),
      practice: (id) => data?.practices.find((p) => p.id === id),
      provider: (id) => data?.providers.find((p) => p.id === id),
      patient: (id) => patients.find((p) => p.id === id),
      location: (id) => ref?.diagoneLocations.find((l) => l.id === id),
      technician: (id) => ref?.technicians.find((t) => t.id === id),
      test: (id) => ref?.testCatalog.find((t) => t.id === id),
      window: (id) => ref?.timeWindows.find((w) => w.id === id),
      patientOf: (order) => patients.find((p) => p.id === order.patientId),
    };
  }, [data, load.status, load.error, load.reload, mutate]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog(): Catalog {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useCatalog must be used inside CatalogProvider");
  return ctx;
}
