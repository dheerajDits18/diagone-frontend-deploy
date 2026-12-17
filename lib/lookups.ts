"use client";

import { useData } from "@/context/DataStore";
import { diagoneLocations, technicians, testCatalog } from "@/mockData";
import type { Order } from "@/types/domain";

/** Live lookups against the editable data store (practices, providers, patients). */
export function useLookups() {
  const d = useData();
  return {
    practice: (id: string) => d.practices.find((p) => p.id === id),
    provider: (id: string) => d.providers.find((p) => p.id === id),
    patient: (id: string) => d.patients.find((p) => p.id === id),
    location: (id: string) => diagoneLocations.find((l) => l.id === id),
    technician: (id?: string) => technicians.find((t) => t.id === id),
    test: (id: string) => testCatalog.find((t) => t.id === id),
    patientOf: (o: Order) => d.patients.find((p) => p.id === o.patientId),
  };
}
