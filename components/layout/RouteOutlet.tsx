"use client";

import * as React from "react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataStore";
import { replaceTo, useRouter } from "@/context/Router";
import { routeAllowed, switchedOff } from "@/lib/routes";
import {
  PageSkeleton,
  ScheduleSkeleton,
} from "@/components/shared/PageSkeleton";
import { useSimulatedLoad } from "@/components/shared/useSimulatedLoad";
import { AccessDenied, NotFound } from "./AccessDenied";

import { OwnerDashboard } from "@/features/dashboard/OwnerDashboard";
import { PlatformDashboard } from "@/features/platform/PlatformDashboard";
import { CompaniesPage } from "@/features/companies/CompaniesPage";
import { CompanyDetail } from "@/features/companies/CompanyDetail";
import { Schedule } from "@/features/schedule/Schedule";
import { OrdersList } from "@/features/orders/OrdersList";
import { NewOrderWizard } from "@/features/orders/NewOrderWizard";
import { FaxOrderWizard } from "@/features/fax/FaxOrderWizard";
import { LiveOrder } from "@/features/orders/LiveOrder";
import { Faxes } from "@/features/fax/Faxes";
import { LiveTestResult } from "@/features/testing/LiveTestResult";
import { LiveDiagnosis } from "@/features/diagnosis/LiveDiagnosis";
import { InvoicePage } from "@/features/invoice/InvoicePage";
import { PracticesList } from "@/features/practices/PracticesList";
import { PracticeDetail } from "@/features/practices/PracticeDetail";
import { Onboarding } from "@/features/practices/Onboarding";
import { OfficePage, OwnPractice } from "@/features/practices/OfficePage";
import { UsersPage } from "@/features/users/UsersPage";
import { LiveUserDetail } from "@/features/users/UserDetail";
import { RolesPage } from "@/features/roles/RolesPage";
import { CompanyProfilePage } from "@/features/companies/CompanyProfilePage";
import { RoleEditor } from "@/features/roles/RoleEditor";
import { TestsPage } from "@/features/tests/TestsPage";
import { HistoryQuestionsPage } from "@/features/tests/HistoryQuestionsPage";
import { TestEditorPage } from "@/features/tests/TestEditorPage";

/** Keyed by the path, so each screen eases in when you move between them. */
export function RouteOutlet() {
  const { roleKey } = useAuth();
  const { match } = useRouter();
  return (
    <div key={match.path + roleKey} className="animate-page-in">
      <RouteContent />
    </div>
  );
}

/** Replaces the address, so Back does not return to the page that sent the user on. */
function GoTo({ path }: { path: string }) {
  React.useEffect(() => replaceTo(path), [path]);
  return <PageSkeleton />;
}

function RouteContent() {
  const { role, roleKey, def: roleDef, features } = useAuth();
  const data = useData();
  const { match } = useRouter();
  // Order screens load from the API and show their own loading state; the others still fake a short load.
  const isLive =
    role === "platform" ||
    (!!match.def &&
      [
        "dashboard",
        "orders",
        "order-",
        "new-order",
        "new-order-",
        "test-",
        "diagnosis-",
        "office",
        "onboarding",
        "users",
        "user-",
        "tests",
        "tests-history",
        "tests-",
      ].includes(match.def.id));
  const simulated = useSimulatedLoad(
    match.def?.prefix
      ? match.def.id + (match.param ?? "") + roleKey
      : match.path + roleKey,
  );
  const loading = simulated && !isLive;
  const def = match.def;
  const allowed = def ? routeAllowed(def, roleDef, features) : false;

  if (!def) return <NotFound />;
  // An old /dashboard link opens the role's own first screen. It is not a refused attempt (OP8).
  if (!allowed && def.id === "dashboard" && roleDef.home !== "dashboard")
    return <GoTo path={roleDef.home} />;
  // An old link to a screen that is switched off does the same, for every role (SA14).
  if (switchedOff(def, features) && roleDef.home !== match.path)
    return <GoTo path={roleDef.home} />;
  if (!allowed)
    return (
      <AccessDenied
        key={match.path}
        what={def.title.toLowerCase()}
        screen={def.title}
      />
    );
  if (loading)
    return def.id === "schedule" ? <ScheduleSkeleton /> : <PageSkeleton />;

  const param = match.param ?? "";
  switch (def.id) {
    case "dashboard":
      return role === "platform" ? <PlatformDashboard /> : <OwnerDashboard />;
    case "companies":
      return <CompaniesPage />;
    case "companies-":
      return <CompaniesPage key={param} filter={param} />;
    case "company-":
      return <CompanyDetail key={param} id={param} />;
    case "schedule":
      return <Schedule />;
    case "orders":
      return <OrdersList />;
    case "order-":
      return <LiveOrder key={param} id={param} />;
    case "new-order":
      return <NewOrderWizard key="new" />;
    case "new-order-":
      return <NewOrderWizard key={param} draftId={param} />;
    case "fax":
      return <Faxes />;
    case "fax-order-": {
      const item = data.intake.find((i) => i.id === param);
      return item ? <FaxOrderWizard key={param} intake={item} /> : <NotFound />;
    }
    case "test-":
      return <LiveTestResult key={param} id={param} />;
    case "diagnosis-":
      return <LiveDiagnosis key={param} id={param} />;
    case "invoice":
      return <InvoicePage />;
    case "practices":
      return <PracticesList />;
    case "practice-": {
      const p = data.practices.find((x) => x.id === param);
      return p ? <PracticeDetail key={p.id} practice={p} /> : <NotFound />;
    }
    case "office":
      return <OwnPractice>{(p) => <OfficePage practice={p} />}</OwnPractice>;
    case "onboarding":
      return <OwnPractice>{(p) => <Onboarding practice={p} />}</OwnPractice>;
    case "users":
      return <UsersPage />;
    case "user-":
      return <LiveUserDetail key={param} id={param} />;
    case "company-profile":
      return <CompanyProfilePage />;
    case "tests":
      return <TestsPage />;
    case "tests-history":
      return <HistoryQuestionsPage />;
    case "tests-":
      return <TestEditorPage key={param} id={param} />;
    case "roles":
      return <RolesPage />;
    case "role-": {
      if (param === "new") return <RoleEditor key="new" />;
      const r = data.roles.find((x) => x.key === param);
      return r ? <RoleEditor key={r.key} roleKey={r.key} /> : <NotFound />;
    }
    default:
      return <NotFound />;
  }
}
