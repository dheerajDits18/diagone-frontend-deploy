import type { Order, ResultCorrection } from "@/types/domain";

/** The "Send back" the technician is correcting now, if any. */
export const openCorrection = (
  o: Pick<Order, "status" | "corrections">,
): ResultCorrection | undefined =>
  o.status === "test_in_progress" ? o.corrections?.at(-1) : undefined;

/** Whether the technician may change this test: after "Send back", only the ones the doctor chose. */
export const isTestOpen = (
  o: Pick<Order, "status" | "corrections">,
  orderTestId: string,
): boolean => {
  const c = openCorrection(o);
  return !c || c.tests.some((t) => t.orderTestId === orderTestId);
};
