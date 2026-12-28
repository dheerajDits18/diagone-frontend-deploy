"use client";

import { useOrder } from "@/lib/orders-api";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { NotFound } from "@/components/layout/AccessDenied";
import { useCatalog } from "@/context/Catalog";
import { DoctorTestResult } from "./DoctorTestResult";

/** Loads the order from the API for the doctor's report screen. An order outside the user's access reads as not found. */
export function LiveDiagnosis({ id }: { id: string }) {
  const catalog = useCatalog();
  const load = useOrder(id);
  if (catalog.status === "error")
    return (
      <ErrorState
        message={catalog.error ?? "The order data could not be loaded."}
        onRetry={catalog.reload}
      />
    );
  if (load.status === "notfound") return <NotFound />;
  if (load.status === "error")
    return (
      <ErrorState
        message={load.error ?? "The order could not be loaded."}
        onRetry={load.reload}
      />
    );
  if (load.status !== "ready" || !load.order || catalog.status !== "ready")
    return <LoadingState />;
  return <DoctorTestResult order={load.order} onChanged={load.setOrder} />;
}
