"use client";

import * as React from "react";
import { toast } from "sonner";
import type { ISODate } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { describeApiError } from "@/lib/api";
import { orderApi } from "@/lib/orders-api";
import { fmtTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAvailability } from "../useAvailability";

/**
 * Move an order to another time. The list is the API's free times with this order's own hold left out; the
 * API releases the old time and resets the hold, and the patient call has to be made again (F6).
 */
export function MoveDialog({ order, open, onOpenChange, onMoved }: { order: ApiOrder; open: boolean; onOpenChange: (v: boolean) => void; onMoved: (o: ApiOrder) => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange}>{open && <MoveForm order={order} onOpenChange={onOpenChange} onMoved={onMoved} />}</Dialog>;
}

function MoveForm({ order, onOpenChange, onMoved }: { order: ApiOrder; onOpenChange: (v: boolean) => void; onMoved: (o: ApiOrder) => void }) {
  const availability = useAvailability(order.diagoneLocationId, order.tests.map((t) => t.testId), order.id);
  const [date, setDate] = React.useState<ISODate | "">("");
  const [windowId, setWindowId] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const openDays = availability.days.filter((d) => !d.tooSoon && d.windows.some((w) => w.available));
  const day = openDays.find((d) => d.date === date);

  const move = async () => {
    if (busy || !date || !windowId) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await orderApi.move(order.id, { date, windowId });
      toast.success("Moved to the new time", { description: "Call the patient again to confirm the new time." });
      onOpenChange(false);
      onMoved(updated);
    } catch (reason) {
      setError(describeApiError(reason, "The order could not be moved."));
      setWindowId("");
      availability.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent
      title="Move to another time"
      description="The old time is released and the hold starts again."
      footer={
        <>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Keep current time
          </Button>
          <Button disabled={busy || !date || !windowId} onClick={move}>
            {busy ? "Moving…" : "Move"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && (
          <Banner tone="danger" title="Not moved">
            {error}
          </Banner>
        )}
        {availability.status === "loading" && <p className="text-[12.5px] text-subtle">Loading free times…</p>}
        {availability.status === "error" && (
          <Banner tone="danger" title="Free times could not be loaded">
            {availability.error}
          </Banner>
        )}
        {availability.status === "ready" && openDays.length === 0 && <p className="text-[12.5px] text-subtle">No free time in the next 12 weeks for these tests here.</p>}
        {openDays.length > 0 && (
          <>
            <div>
              <p className="mb-1 text-[12.5px] font-medium">Date</p>
              <Select
                value={date}
                onValueChange={(v) => {
                  setDate(v);
                  setWindowId("");
                }}
              >
                <SelectTrigger aria-label="Date">
                  <SelectValue placeholder="Select a date" />
                </SelectTrigger>
                <SelectContent>
                  {openDays.map((d) => (
                    <SelectItem key={d.date} value={d.date}>
                      {new Date(`${d.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {day && (
              <div className="grid gap-2 sm:grid-cols-2">
                {day.windows.map((w) => (
                  <button
                    key={w.windowId}
                    type="button"
                    disabled={!w.available}
                    onClick={() => setWindowId(w.windowId)}
                    aria-pressed={windowId === w.windowId}
                    className={cn("num flex items-center justify-between rounded-md border px-3 py-2 text-[12.5px] transition", windowId === w.windowId ? "border-primary bg-primary-soft font-semibold text-primary ring-1 ring-primary" : "border-hairline hover:border-primary", !w.available && "cursor-not-allowed text-slate-400 line-through")}
                  >
                    {fmtTime(w.start)} – {fmtTime(w.end)}
                    <span className="text-[11px] font-normal text-subtle no-underline">{w.available ? "Available" : "Full"}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </DialogContent>
  );
}
