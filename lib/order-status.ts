import type {
  InsuranceResult,
  OrderStatus,
  OrderSummary,
  OrderTestStatus,
  Patient,
  PreparationHow,
} from "@/types/domain";

/** Labels and tones for order and test status. Pure: no sample data and no fixed date. */

export type Tone =
  | "neutral"
  | "emerald"
  | "amber"
  | "rose"
  | "teal"
  | "blue"
  | "violet"
  | "dark";

export const patientName = (p?: Patient) =>
  p ? `${p.firstName} ${p.lastName}` : "Unknown patient";
export const patientShortLabel = (p?: Patient) =>
  p ? `${p.firstName[0]}. ${p.lastName}` : "—";
export const STATUS_META: Record<
  OrderStatus,
  { label: string; tone: Tone; stage: number }
> = {
  draft: { label: "Drafted", tone: "neutral", stage: 0 },
  received: { label: "New", tone: "blue", stage: 0 },
  needs_information: { label: "Pending", tone: "amber", stage: 0 },
  new: { label: "New", tone: "blue", stage: 1 },
  insurance_verified: { label: "Insurance verified", tone: "violet", stage: 1 },
  scheduled: { label: "Confirmed", tone: "emerald", stage: 2 },
  no_show: { label: "No show", tone: "rose", stage: 2 },
  test_in_progress: { label: "Test in-progress", tone: "violet", stage: 3 },
  test_performed: { label: "Test performed", tone: "emerald", stage: 3 },
  pending_result: { label: "Pending result", tone: "amber", stage: 4 },
  report_in_progress: { label: "Report in-progress", tone: "amber", stage: 4 },
  result_finalized: { label: "Result finalized", tone: "emerald", stage: 5 },
  delivered: { label: "Delivered", tone: "emerald", stage: 5 },
  delivery_failed: { label: "Delivery failed", tone: "rose", stage: 5 },
  closed: { label: "Closed", tone: "dark", stage: 6 },
  cancelled: { label: "Canceled", tone: "rose", stage: -1 },
};

export const LIFECYCLE_STAGES = [
  "Order created",
  "Insurance verified",
  "Confirmed",
  "Test performed",
  "Pending result",
  "Result finalized",
  "Closed",
];

export const INSURANCE_META: Record<
  InsuranceResult,
  { label: string; tone: Tone }
> = {
  checking: { label: "Checking", tone: "amber" },
  covered: { label: "Covered", tone: "emerald" },
  self_pay: { label: "Self-pay", tone: "blue" },
  denied: { label: "Denied", tone: "rose" },
};

/** How the patient got the preparation instructions (NS13). */
export const PREPARATION_HOW: Record<PreparationHow, string> = {
  printed: "Printed",
  phone: "By phone",
  other: "Other",
};

export const TEST_STATUS_META: Record<
  OrderTestStatus,
  { label: string; tone: Tone }
> = {
  pending: { label: "Pending", tone: "neutral" },
  performed: { label: "Performed", tone: "emerald" },
  declined: { label: "Declined", tone: "rose" },
  skipped: { label: "Skipped", tone: "neutral" },
};

/** The API works out "due soon" and "overdue" with the company's settings and the date at the location. */
export const isReportOverdue = (o: OrderSummary) =>
  o.results?.dueStatus === "overdue";
export const isReportDueSoon = (o: OrderSummary) =>
  o.results?.dueStatus === "due_soon";

/** The order's status as shown. "Due soon" is only for the people who sign reports and for operations. */
export function statusDisplay(
  o: OrderSummary,
  showDueSoon: boolean,
): { label: string; tone: Tone } {
  if (isReportOverdue(o)) return { label: "Report overdue", tone: "rose" };
  if (showDueSoon && isReportDueSoon(o))
    return { label: "Report due soon", tone: "amber" };
  return STATUS_META[o.status];
}
