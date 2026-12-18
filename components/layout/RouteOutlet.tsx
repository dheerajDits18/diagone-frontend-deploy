"use client";

import * as React from "react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { useRouter } from "@/context/Router";
import { routeAllowed } from "@/lib/routes";
import { canAccessOrder } from "@/lib/selectors";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { useSimulatedLoad } from "@/components/shared/useSimulatedLoad";
import { AccessDenied, NotFound } from "./AccessDenied";

import { Dashboard } from "@/features/dashboard/Dashboard";
import { RevenueView } from "@/features/dashboard/RevenueView";
import { Schedule } from "@/features/schedule/Schedule";
import { OrdersList } from "@/features/orders/OrdersList";
import { OrderDetail } from "@/features/orders/OrderDetail";
import { NewOrderWizard } from "@/features/orders/NewOrderWizard";
import { Faxes } from "@/features/fax/Faxes";
import { TestResult } from "@/features/testing/TestResult";
import { DoctorTestResult } from "@/features/diagnosis/DoctorTestResult";
import { InvoicePage } from "@/features/invoice/InvoicePage";
import { PracticesList } from "@/features/practices/PracticesList";
import { PracticeDetail } from "@/features/practices/PracticeDetail";
import { Onboarding } from "@/features/practices/Onboarding";
import { UsersPage } from "@/features/users/UsersPage";
import { UserDetail } from "@/features/users/UserDetail";
import { GroupDetail } from "@/features/users/GroupDetail";
import { Training } from "@/features/training/Training";
import { Messages } from "@/features/message/Messages";
import { RolesPage } from "@/features/roles/RolesPage";
import { RoleEditor } from "@/features/roles/RoleEditor";

export function RouteOutlet() {
  const { role, roleKey, def: roleDef } = useAuth();
  const data = useData();
  const { match } = useRouter();
  const loading = useSimulatedLoad(match.def?.prefix ? match.def.id + (match.param ?? "") + roleKey : match.path + roleKey);
  const deniedLogged = React.useRef<string | null>(null);

  const def = match.def;
  const allowed = def ? routeAllowed(def, roleDef) : false;

  React.useEffect(() => {
    if (def && !allowed && deniedLogged.current !== match.path + roleKey) {
      deniedLogged.current = match.path + roleKey;
      data.log("phi_access", "Access denied", `${roleDef.shortLabel} attempted to open ${def.title}.`, { sensitive: true });
    }
  }, [def, allowed, match.path, roleKey, roleDef, data]);

  if (!def) return <NotFound />;
  if (!allowed) return <AccessDenied what={def.title.toLowerCase()} />;
  if (loading) return <PageSkeleton />;

  const param = match.param ?? "";
  const order = param ? data.orders.find((o) => o.id === param) : undefined;
  const orderGuard = (node: React.ReactNode) => {
    if (!order) return <NotFound />;
    if (!canAccessOrder(order, role, roleDef)) return <AccessDenied what={`order ${order.id}`} />;
    return node;
  };

  switch (def.id) {
    case "dashboard":
      return <Dashboard />;
    case "dashboard-revenue":
      return <RevenueView />;
    case "revenue-":
      return <RevenueView practiceId={param} />;
    case "schedule":
      return <Schedule />;
    case "orders":
      return <OrdersList />;
    case "order-":
      return orderGuard(order && <OrderDetail key={order.id} order={order} />);
    case "new-order":
      return <NewOrderWizard key="new" />;
    case "new-order-":
      return orderGuard(<NewOrderWizard key={param} draftId={param} />);
    case "fax":
      return <Faxes />;
    case "fax-order-": {
      const item = data.intake.find((i) => i.id === param);
      return item ? <NewOrderWizard key={param} intake={item} /> : <NotFound />;
    }
    case "test-":
      return orderGuard(order && <TestResult key={order.id} order={order} />);
    case "diagnosis-":
      return orderGuard(order && <DoctorTestResult key={order.id} order={order} />);
    case "invoice":
      return <InvoicePage />;
    case "practices":
      return <PracticesList />;
    case "practice-": {
      const p = data.practices.find((x) => x.id === param);
      return p ? <PracticeDetail key={p.id} practice={p} mode="admin" /> : <NotFound />;
    }
    case "office": {
      const p = data.practices.find((x) => x.id === roleDef.persona.scopeId)!;
      return <PracticeDetail practice={p} mode="office" />;
    }
    case "onboarding":
      return <Onboarding />;
    case "users":
      return <UsersPage />;
    case "user-": {
      const u = data.users.find((x) => x.id === param);
      return u ? <UserDetail key={u.id} user={u} /> : <NotFound />;
    }
    case "group-": {
      const g = data.groups.find((x) => x.id === param);
      return g ? <GroupDetail key={g.id} group={g} /> : <NotFound />;
    }
    case "roles":
      return <RolesPage />;
    case "role-": {
      if (param === "new") return <RoleEditor key="new" />;
      const r = data.roles.find((x) => x.key === param);
      return r ? <RoleEditor key={r.key} roleKey={r.key} /> : <NotFound />;
    }
    case "training":
      return <Training />;
    case "message":
      return <Messages />;
    default:
      return <NotFound />;
  }
}
