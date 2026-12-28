"use client";
import { navigateTo } from "@/context/Router";

import { ShieldAlert } from "lucide-react";
import { NotFoundView } from "@/components/shared/NotFoundView";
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
      <h1 className="text-lg font-semibold">
        You do not have access to this page
      </h1>
      <p className="mt-2 text-sm text-muted">
        The <span className="font-medium text-ink">{def.label}</span> role
        cannot open {what}.
      </p>
      <Button className="mt-6" onClick={() => navigateTo(def.home)}>
        Go to my dashboard
      </Button>
    </Card>
  );
}

export function NotFound() {
  const { def } = useAuth();
  return (
    <NotFoundView
      title="We can't find that page or record"
      body="This link does not match anything you can open. It may have been removed, or it belongs to someone else."
      action={
        <>
          <Button
            variant="outline"
            size="lg"
            onClick={() => window.history.back()}
          >
            Go back
          </Button>
          <Button size="lg" onClick={() => navigateTo(def.home)}>
            Go to my dashboard
          </Button>
        </>
      }
    />
  );
}
