"use client";

import { useOrder } from "@/lib/orders-api";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { NotFound } from "@/components/layout/AccessDenied";
import { useCatalog } from "@/context/Catalog";
import { OrderDetail } from "./OrderDetail";

/**
 * Loads one order from the API and shows it. The API answers 404 for an order that does not exist and for
 * one outside the signed-in user's access, so both show the same "not found" page (A2).
 */
export function LiveOrder({ id }: { id: string }) {
  const catalog = useCatalog();
  const load = useOrder(id);
  if (catalog.status === "error") return <ErrorState message={catalog.error ?? "The order data could not be loaded."} onRetry={catalog.reload} />;
  if (load.status === "notfound") return <NotFound />;
  if (load.status === "error") return <ErrorState message={load.error ?? "The order could not be loaded."} onRetry={load.reload} />;
  if (load.status !== "ready" || !load.order || catalog.status !== "ready") return <LoadingState />;
  return <OrderDetail order={load.order} onChanged={load.setOrder} onReload={load.reload} />;
}
