"use client";

import * as React from "react";
import { toast } from "sonner";
import type { MoveToTodayOptions } from "@/types/domain";
import type { ApiOrder } from "@/lib/api-types";
import { useCatalog } from "@/context/Catalog";
import { describeApiError } from "@/lib/api";
import { orderApi } from "@/lib/orders-api";
import { useLoad } from "@/lib/use-load";
import { fmtTime, fmtUS } from "@/lib/dates";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  order: ApiOrder;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMoved: (order: ApiOrder) => void;
}

/**
 * The patient is here on another day than the booked one (NS11). The booked time and technician are chosen
 * already when that technician is free today; if not, operations picks another. The API checks it again.
 */
export function MoveToTodayDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <MoveToTodayForm {...props} />}
    </Dialog>
  );
}

function MoveToTodayForm({ order, onOpenChange, onMoved }: Props) {
  const L = useCatalog();
  const load = useLoad<MoveToTodayOptions>(
    `today:${order.id}:${order.version}`,
    () => orderApi.moveToTodayOptions(order.id),
  );
  const [pickedWindow, setPickedWindow] = React.useState<string | null>(null);
  const [pickedTech, setPickedTech] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const options = load.data;
  const windowId = pickedWindow ?? options?.windowId ?? "";
  const free =
    options?.windows.find((w) => w.windowId === windowId)?.technicians ?? [];
  // Whoever is chosen stays chosen only while they are free at the chosen time.
  const wanted = pickedTech ?? options?.technicianId;
  const technicianId = free.some((t) => t.id === wanted) ? wanted! : "";
  const booked = L.technician(options?.technicianId ?? undefined)?.name;
  const isBookedFree = free.some((t) => t.id === options?.technicianId);

  const move = async () => {
    if (busy || !technicianId) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await orderApi.moveToToday(order.id, {
        windowId,
        technicianId,
      });
      onOpenChange(false);
      toast.success("Moved to today", {
        description: "The technician can start the visit now.",
      });
      onMoved(updated);
    } catch (reason) {
      setError(describeApiError(reason, "The visit could not be moved."));
      load.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent
      title="Move to today"
      description="Use this when the patient is here on another day than the booked one. The visit stays confirmed."
      footer={
        <>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Go back
          </Button>
          <Button disabled={busy || !technicianId} onClick={move}>
            {busy ? "Moving…" : "Move to today"}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-[13px]">
        {error && (
          <Banner tone="danger" title="Not moved">
            {error}
          </Banner>
        )}
        {load.status === "loading" && (
          <p className="text-subtle">Checking who is free today…</p>
        )}
        {load.status === "error" && (
          <Banner tone="danger" title="This visit cannot move to today">
            {describeApiError(load.error)}
          </Banner>
        )}
        {options && load.status !== "error" && (
          <>
            <p>
              Booked for {fmtUS(order.appointment?.date)}. It moves to{" "}
              {fmtUS(options.date)}.
            </p>
            <div>
              <p className="mb-1 text-[12.5px] font-medium">Time</p>
              <Select value={windowId} onValueChange={setPickedWindow}>
                <SelectTrigger aria-label="Time">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.windows.map(({ windowId: id, technicians }) => {
                    const w = L.window(id);
                    return (
                      <SelectItem
                        key={id}
                        value={id}
                        disabled={!technicians.length}
                      >
                        {w ? `${fmtTime(w.start)} – ${fmtTime(w.end)}` : id}
                        {technicians.length ? "" : " (nobody is free)"}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            {!isBookedFree && (
              <Banner
                tone="warning"
                title={`${booked ?? "The booked technician"} is not free at this time today`}
              >
                {free.length
                  ? "Choose another technician, or another time."
                  : "Nobody else is free then either. Choose another time."}
              </Banner>
            )}
            {free.length > 0 && (
              <div>
                <p className="mb-1 text-[12.5px] font-medium">Technician</p>
                <Select value={technicianId} onValueChange={setPickedTech}>
                  <SelectTrigger aria-label="Technician">
                    <SelectValue placeholder="Select technician" />
                  </SelectTrigger>
                  <SelectContent>
                    {free.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </>
        )}
      </div>
    </DialogContent>
  );
}
