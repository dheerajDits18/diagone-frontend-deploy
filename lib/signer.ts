import type { SignerCheck } from "@/types/domain";

/**
 * The licence check that counts now (L3): a refusal the API gave while the page was open, for example
 * because the licence expired since, or else what came with the order. A successful save brings a fresh
 * check with the order, so the page then drops the refusal.
 */
export function currentCheck(
  fromOrder: SignerCheck | undefined,
  refused: SignerCheck | null,
): SignerCheck | undefined {
  return refused?.code === "LICENCE_INVALID" ? refused : fromOrder;
}

/** True while the report may be saved but not submitted. */
export function licenceStopsSubmit(check: SignerCheck | undefined): boolean {
  return check?.code === "LICENCE_INVALID";
}
