"use client";

import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";

/** The Super Admin's home. The figures and the companies list arrive in FE-SA-2. */
export function PlatformDashboard() {
  return (
    <>
      <PageHeader title="Platform dashboard" />
      <EmptyState icon={Building2} title="Companies come next" body="This view will list the companies on Diagone and their owners. It never shows a company's patients or orders." />
    </>
  );
}
