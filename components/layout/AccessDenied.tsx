"use client";
import { navigateTo } from "@/context/Router";


import { ShieldAlert, SearchX } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function AccessDenied({ what }: { what: string }) {
  const { def } = useAuth();
  return (
    <Card className="mx-4 mt-10 max-w-lg p-8 text-center md:mx-auto">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <ShieldAlert className="size-6" />
      </div>
      <h1 className="text-lg font-semibold">You do not have access to this page</h1>
      <p className="mt-2 text-sm text-muted">
        The <span className="font-medium text-ink">{def.label}</span> role cannot open {what}. The attempt was recorded in the activity log.
      </p>
      <Button className="mt-6" onClick={() => (navigateTo(def.home))}>
        Go to my dashboard
      </Button>
    </Card>
  );
}

export function NotFound() {
  const { def } = useAuth();
  return (
    <Card className="mx-4 mt-10 max-w-lg p-8 text-center md:mx-auto">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <SearchX className="size-6" />
      </div>
      <h1 className="text-lg font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-muted">This link does not match a page or record you can open.</p>
      <Button className="mt-6" onClick={() => (navigateTo(def.home))}>
        Go to my dashboard
      </Button>
    </Card>
  );
}
