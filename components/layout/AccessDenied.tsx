"use client";
import { navigateTo } from "@/context/Router";

import * as React from "react";
import { ShieldAlert } from "lucide-react";
import { api } from "@/lib/api";
import { homeOf } from "@/lib/routes";
import { NotFoundView } from "@/components/shared/NotFoundView";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const homeLabel = (home: string) =>
  home === "dashboard" ? "Go to my dashboard" : "Go to my home page";

/**
 * A screen the role cannot open. The attempt is recorded by the API (POST /audit/refusals), and the
 * screen says so only once the API has confirmed it.
 */
export function AccessDenied({
  what,
  screen,
}: {
  what: string;
  screen: string;
}) {
  const { def, features } = useAuth();
  const [recorded, setRecorded] = React.useState<"saving" | "yes" | "no">(
    "saving",
  );
  const sent = React.useRef(false);
  React.useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    api
      .post<{ recorded: boolean }>("audit/refusals", { screen })
      .then((r) => setRecorded(r.recorded ? "yes" : "no"))
      .catch(() => setRecorded("no"));
  }, [screen]);
  return (
    <Card className="mx-4 mt-10 max-w-lg p-8 text-center md:mx-auto">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger-text">
        <ShieldAlert className="size-6" />
      </div>
      <h1 className="text-lg font-semibold">
        You do not have access to this page
      </h1>
      <p className="mt-2 text-sm text-muted">
        The <span className="font-medium text-ink">{def.label}</span> role
        cannot open {what}.
        {recorded === "yes" && " The attempt was recorded in the activity log."}
        {recorded === "no" && " The attempt could not be recorded."}
      </p>
      {/* A role that can open no screen has nowhere to go. */}
      {homeOf(def, features) && (
        <Button className="mt-6" onClick={() => navigateTo(def.home)}>
          {homeLabel(def.home)}
        </Button>
      )}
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
            {homeLabel(def.home)}
          </Button>
        </>
      }
    />
  );
}
