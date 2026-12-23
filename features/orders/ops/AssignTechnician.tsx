"use client";

import * as React from "react";
import { toast } from "sonner";
import type { ApiOrder } from "@/lib/api-types";
import { describeApiError } from "@/lib/api";
import { orderApi } from "@/lib/orders-api";
import { useLoad } from "@/lib/use-load";
import { Banner, Section } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Pick a technician and confirm. Only technicians the API lists are offered: at this location, free at
 * that time, and able to do every test (F3). The API refuses confirm until insurance is verified and the
 * patient has been called (F2), and refuses a technician who has just been booked (F5).
 */
export function AssignTechnician({
  order,
  onChanged,
  callNeeded,
}: {
  order: ApiOrder;
  onChanged: (o: ApiOrder) => void;
  callNeeded: boolean;
}) {
  const load = useLoad<{ technicians: { id: string; name: string }[] }>(
    callNeeded ? null : `elig:${order.id}:${order.version}`,
    () => orderApi.eligibleTechnicians(order.id),
  );
  const [tech, setTech] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const techs = load.data?.technicians ?? [];

  const confirm = async () => {
    if (busy || !tech) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await orderApi.confirm(order.id, tech);
      toast.success("Booking confirmed", {
        description: `${order.orderNumber} is scheduled. The practice sees the date and time.`,
      });
      onChanged(updated);
    } catch (reason) {
      setError(describeApiError(reason, "The booking could not be confirmed."));
      // The list may have changed under us: reload it and clear the choice.
      setTech("");
      load.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Assign technician">
      {callNeeded ? (
        <p className="text-[12.5px] text-subtle">
          Call the patient and record the call first. The technician list
          unlocks after that.
        </p>
      ) : (
        <div className="space-y-3">
          {error && (
            <Banner tone="danger" title="Not confirmed">
              {error}
            </Banner>
          )}
          {load.status === "loading" && (
            <p className="text-[12.5px] text-subtle">Loading technicians…</p>
          )}
          {load.status === "error" && (
            <Banner tone="danger" title="Technicians could not be loaded">
              {describeApiError(load.error)}
              <div className="mt-2">
                <Button size="sm" variant="outline" onClick={load.reload}>
                  Try again
                </Button>
              </div>
            </Banner>
          )}
          {load.status === "ready" && techs.length === 0 && (
            <Banner tone="warning" title="No technician is free">
              No technician at this location is free then and able to do every
              test. Move the order to another time.
            </Banner>
          )}
          {load.status === "ready" && techs.length > 0 && (
            <div className="flex max-w-md items-end gap-2">
              <div className="flex-1">
                <p className="mb-1 text-[12.5px] font-medium">Technician</p>
                <Select value={tech} onValueChange={setTech}>
                  <SelectTrigger aria-label="Technician">
                    <SelectValue placeholder="Select technician" />
                  </SelectTrigger>
                  <SelectContent>
                    {techs.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={confirm} disabled={!tech || busy}>
                {busy ? "Confirming…" : "Confirm booking"}
              </Button>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
