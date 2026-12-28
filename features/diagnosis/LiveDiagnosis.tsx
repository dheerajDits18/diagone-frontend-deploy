"use client";

import { useOrder } from "@/lib/orders-api";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { NotFound } from "@/components/layout/AccessDenied";
import { useCatalog } from "@/context/Catalog";
import { openCorrection } from "@/lib/corrections";
import { DoctorTestResult } from "./DoctorTestResult";
import { TestReport } from "./TestReport";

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
  const { order, setOrder } = load;
  if (order.reportForm?.format !== "by_test")
    return <DoctorTestResult order={order} onChanged={setOrder} />;
  // Sending back clears results, so the form starts again from what the API returned.
  const key = `${order.corrections?.length ?? 0}-${!!openCorrection(order)}`;
  return (
    <TestReport
      key={key}
      order={order}
      onChanged={setOrder}
      onReload={load.reload}
    />
  );
}
