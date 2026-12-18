"use client";
import { navigateTo } from "@/context/Router";


import * as React from "react";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ROLES } from "@/lib/rbac";
import type { BuiltInRoleKey } from "@/types/rbac";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const STEPS: { role: BuiltInRoleKey; to: string; title: string; body: string }[] = [
  { role: "clinic", to: "new-order", title: "Create a patient order", body: "Find or add the patient, pick tests and diagnostic codes, choose the nearest location and an open slot, upload documents, review and save." },
  { role: "operations", to: "order-DG-24117", title: "Verify insurance", body: "On the Overview tab, fill in the insurance provider and owing amount and tick each test you verified. The slot stays held until then." },
  { role: "operations", to: "order-DG-24109", title: "Call the patient and confirm", body: "Use the blue banner to confirm after calling the patient, then assign a technician who works at that location and can run every test." },
  { role: "operations", to: "fax", title: "Place an order from a fax", body: "Assign the caller ID, then click + to open the fax beside the order form. The operator picks the date and time." },
  { role: "technician", to: "dashboard", title: "Perform the tests", body: "Open today's appointment, press Perform test, then complete History, Order (Yes or No per test, with a declination if No) and Document, and submit." },
  { role: "doctor", to: "orders", title: "Diagnose and finalize", body: "Click Finalize on an order, complete the 15-question diagnosis beside the patient's results, then submit. The report goes out by email and fax." },
  { role: "operations", to: "invoice", title: "Invoice offline", body: "Generate an invoice for a practice and mark it settled offline. No payments are taken in Diagone." },
  { role: "operations", to: "users", title: "Admin: users, groups and activity", body: "Manage users, data-permission groups and the job-role matrix. The activity log records every action, including revealed patient data." },
  { role: "superadmin", to: "roles", title: "Super Admin: roles and permissions", body: "Create roles, choose what each one can see and do, and add new permissions. Changes apply the moment you switch to that role." },
];

export function DemoGuide({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { setRole } = useAuth();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Lifecycle guide" description="Click any step to switch to that role and open the right screen." className="max-w-xl">
        <ol className="space-y-2">
          {STEPS.map((s, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => {
                  setRole(s.role);
                  onOpenChange(false);
                  window.setTimeout(() => (navigateTo(s.to)), 30);
                }}
                className="group flex w-full items-start gap-3 rounded-md border border-hairline px-3 py-2.5 text-left hover:border-primary hover:bg-primary-soft/40"
              >
                <span className="num mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-ink">{s.title}</span>
                  <span className="block text-[11px] font-medium text-primary">{ROLES[s.role].label}</span>
                  <span className="mt-0.5 block text-[12px] text-muted">{s.body}</span>
                </span>
                <ArrowRight className="mt-1 size-4 text-subtle group-hover:text-primary" />
              </button>
            </li>
          ))}
        </ol>
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
}
