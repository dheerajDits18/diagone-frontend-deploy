import type { Order } from "@/types/domain";
import type { RoleDefinition } from "@/types/rbac";
import type { ViewKey } from "@/lib/rbac";
import { diagoneLocations, practices, referringProviders, technicians, testCatalog } from "@/mockData";
import { DEMO_TODAY } from "@/lib/dates";
import { INSURANCE_META, LIFECYCLE_STAGES, STATUS_META, TEST_STATUS_META, patientName, patientShortLabel, statusDisplayOn, isReportOverdueOn, type Tone } from "@/lib/order-status";

export { INSURANCE_META, LIFECYCLE_STAGES, STATUS_META, TEST_STATUS_META, patientName, patientShortLabel };
export type { Tone };

export const practiceById = (id: string) => practices.find((p) => p.id === id);
export const practiceLocationById = (practiceId: string, locId: string) => practiceById(practiceId)?.locations.find((l) => l.id === locId);
export const locationById = (id: string) => diagoneLocations.find((l) => l.id === id);
export const providerById = (id: string) => referringProviders.find((p) => p.id === id);
export const technicianById = (id?: string) => technicians.find((t) => t.id === id);
export const testCode = (id: string) => testCatalog.find((t) => t.id === id)?.code ?? id;
export const testName = (id: string) => testCatalog.find((t) => t.id === id)?.name ?? id;

/** Report is overdue when results are awaiting diagnosis past their due date. */
export function isReportOverdue(o: Order): boolean {
  return isReportOverdueOn(o, DEMO_TODAY);
}

export function statusDisplay(o: Order): { label: string; tone: Tone } {
  return statusDisplayOn(o, DEMO_TODAY);
}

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
    case "platform":
      return []; // A Super Admin never sees a company's orders (D2).
  }
}

export function canAccessOrder(o: Order, role: ViewKey, def: RoleDefinition): boolean {
  return scopeOrders([o], role, def).length === 1;
}
