import type { Order, OrderStatus, Patient, InsuranceResult, OrderTestStatus } from "@/types/domain";
import type { RoleDefinition } from "@/types/rbac";
import type { ViewKey } from "@/lib/rbac";
import { diagoneLocations, practices, referringProviders, technicians, testCatalog } from "@/mockData";
import { DEMO_TODAY } from "@/lib/dates";

export type Tone = "neutral" | "emerald" | "amber" | "rose" | "teal" | "blue" | "violet" | "dark";

export const patientName = (p?: Patient) => (p ? `${p.firstName} ${p.lastName}` : "Unknown patient");
export const patientShortLabel = (p?: Patient) => (p ? `${p.firstName[0]}. ${p.lastName}` : "—");
export const practiceById = (id: string) => practices.find((p) => p.id === id);
export const practiceLocationById = (practiceId: string, locId: string) => practiceById(practiceId)?.locations.find((l) => l.id === locId);
export const locationById = (id: string) => diagoneLocations.find((l) => l.id === id);
export const providerById = (id: string) => referringProviders.find((p) => p.id === id);
export const technicianById = (id?: string) => technicians.find((t) => t.id === id);
export const testCode = (id: string) => testCatalog.find((t) => t.id === id)?.code ?? id;
export const testName = (id: string) => testCatalog.find((t) => t.id === id)?.name ?? id;

/** Report is overdue when results are awaiting diagnosis past their due date. */
export function isReportOverdue(o: Order): boolean {
  return (o.status === "pending_result" || o.status === "report_in_progress") && !!o.results?.dueDate && o.results.dueDate < DEMO_TODAY;
}

export const STATUS_META: Record<OrderStatus, { label: string; tone: Tone; stage: number }> = {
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

export function statusDisplay(o: Order): { label: string; tone: Tone } {
  if (isReportOverdue(o)) return { label: "Report over due", tone: "rose" };
  return STATUS_META[o.status];
}

export const LIFECYCLE_STAGES = ["Order created", "Insurance verified", "Confirmed", "Test performed", "Pending result", "Result finalized", "Closed"];

export const INSURANCE_META: Record<InsuranceResult, { label: string; tone: Tone }> = {
  checking: { label: "Checking", tone: "amber" },
  covered: { label: "Covered", tone: "emerald" },
  self_pay: { label: "Self-pay", tone: "blue" },
  denied: { label: "Denied", tone: "rose" },
};

export const TEST_STATUS_META: Record<OrderTestStatus, { label: string; tone: Tone }> = {
  pending: { label: "Pending", tone: "neutral" },
  performed: { label: "Performed", tone: "emerald" },
  declined: { label: "Declined", tone: "rose" },
  skipped: { label: "Skipped", tone: "neutral" },
};

/** Row-level data scope: what each portal experience is allowed to see (`role` is the view from useAuth). */
export function scopeOrders(orders: Order[], role: ViewKey, def: RoleDefinition): Order[] {
  switch (role) {
    case "clinic":
      return orders.filter((o) => o.practiceId === def.persona.scopeId);
    case "doctor":
      return orders.filter((o) => o.practiceId === def.persona.scopeId && o.status !== "draft");
    case "technician":
      return orders.filter((o) => o.appointment?.technicianId === def.persona.technicianId);
    case "operations":
      return orders.filter((o) => o.status !== "draft");
  }
}

export function canAccessOrder(o: Order, role: ViewKey, def: RoleDefinition): boolean {
  return scopeOrders([o], role, def).length === 1;
}
