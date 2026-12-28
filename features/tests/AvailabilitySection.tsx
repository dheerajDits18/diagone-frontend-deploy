"use client";

import * as React from "react";
import { toast } from "sonner";
import { CheckRow } from "@/components/shared/Form";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import type { TestAvailability } from "@/types/domain";
import { NumberInput } from "@/components/shared/NumberInput";

/** Which clinics may order the test and at what price, and who performs it. Saved apart from the draft. */
export function AvailabilitySection({
  value,
  onChange,
  isDirty,
  onSave,
}: {
  value: TestAvailability;
  onChange: (value: TestAvailability) => void;
  isDirty: boolean;
  /** False when saving failed. */
  onSave: () => Promise<boolean>;
}) {
  const [busy, setBusy] = React.useState(false);
  const { clinics, technicians } = value;
  const setClinic = (
    id: string,
    change: { isListed?: boolean; price?: number },
  ) =>
    onChange({
      ...value,
      clinics: clinics.map((c) =>
        c.practiceId === id ? { ...c, ...change } : c,
      ),
    });
  const free = clinics.filter((c) => c.isListed && !c.price);

  const save = async () => {
    setBusy(true);
    const saved = await onSave();
    setBusy(false);
    if (saved) toast.success("Clinics and technicians saved");
  };

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-[12.5px] text-muted">
        These take effect as soon as you save them. They are not part of a
        version.
      </p>
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold">
          Clinics that can order it
        </legend>
        {clinics.length ? (
          <ul className="divide-y divide-hairline rounded-md border border-hairline">
            {clinics.map((c) => (
              <li
                key={c.practiceId}
                className="flex min-h-12 items-center justify-between gap-4 px-3 py-2"
              >
                <CheckRow
                  label={c.name}
                  checked={c.isListed}
                  onChange={(isListed) => setClinic(c.practiceId, { isListed })}
                />
                {c.isListed && (
                  <label className="flex shrink-0 items-center gap-2 text-[12.5px] text-muted">
                    Price $
                    <NumberInput
                      className="w-28 text-right"
                      aria-label={`Price for ${c.name} in dollars`}
                      decimals={2}
                      fixed
                      max={1_000_000}
                      value={c.price / 100}
                      onChange={(n) =>
                        setClinic(c.practiceId, {
                          price: Math.round((n ?? 0) * 100),
                        })
                      }
                    />
                  </label>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-subtle">You have no clinics yet.</p>
        )}
      </fieldset>
      {free.length > 0 && (
        <Banner
          tone="warning"
          title={`The price is $0.00 for ${free.map((c) => c.name).join(", ")}`}
        />
      )}
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold">
          Technicians who can perform it
        </legend>
        {technicians.length ? (
          <ul className="divide-y divide-hairline rounded-md border border-hairline">
            {technicians.map((t) => (
              <li key={t.technicianId} className="px-3 py-3">
                <CheckRow
                  label={t.name}
                  checked={t.canPerform}
                  onChange={(canPerform) =>
                    onChange({
                      ...value,
                      technicians: technicians.map((x) =>
                        x.technicianId === t.technicianId
                          ? { ...x, canPerform }
                          : x,
                      ),
                    })
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-subtle">
            You have no technicians yet.
          </p>
        )}
      </fieldset>
      <Button onClick={save} disabled={busy || !isDirty}>
        {busy ? "Saving…" : "Save clinics and technicians"}
      </Button>
    </div>
  );
}
