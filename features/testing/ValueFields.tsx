"use client";

import * as React from "react";
import { NumberInput } from "@/components/shared/NumberInput";
import type { RecordedValue, ValueField } from "@/types/domain";

/** Numbers being filled in, by value and side. */
export type Values = Record<string, number | null>;
export type ValueInput = Pick<RecordedValue, "valueId" | "side" | "value">;

const keyOf = (id: string, side: RecordedValue["side"]) =>
  `${id}:${side ?? ""}`;
const sidesOf = (f: ValueField): RecordedValue["side"][] =>
  f.sides === "left_right" ? ["left", "right"] : [null];

export const valuesFrom = (saved: RecordedValue[] = []): Values =>
  Object.fromEntries(saved.map((v) => [keyOf(v.valueId, v.side), v.value]));

export const valuesToSend = (
  fields: ValueField[],
  values: Values,
): ValueInput[] =>
  fields.flatMap((f) =>
    sidesOf(f).flatMap((side) => {
      const value = values[keyOf(f.id, side)] ?? null;
      return value === null ? [] : [{ valueId: f.id, side, value }];
    }),
  );

const isOpen = (f: ValueField, values: Values) =>
  f.required &&
  sidesOf(f).some((s) => (values[keyOf(f.id, s)] ?? null) === null);
export const missingValues = (fields: ValueField[], values: Values) =>
  fields.filter((f) => isOpen(f, values));

/**
 * The numbers the technician records. It says only whether a number is there, never whether it is
 * inside the limits (TB6).
 */
export function ValueFields({
  name,
  fields,
  values,
  onChange,
  readOnly,
  showMissing,
}: {
  name: string;
  fields: ValueField[];
  values: Values;
  onChange: (values: Values) => void;
  readOnly: boolean;
  showMissing: boolean;
}) {
  return (
    <ul className="divide-y divide-hairline rounded-card border border-line-soft bg-surface shadow-card">
      {fields.map((f) => (
        <li key={f.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
          <div className="min-w-40 flex-1">
            <p className="text-[13px] font-medium">
              {f.label}
              {!f.required && (
                <span className="font-normal text-subtle"> (optional)</span>
              )}
            </p>
            {showMissing && isOpen(f, values) && (
              <p className="text-[11.5px] text-rose-700">
                {f.sides === "left_right"
                  ? "Enter both sides."
                  : "Enter the number."}
              </p>
            )}
          </div>
          {sidesOf(f).map((side) => {
            const key = keyOf(f.id, side);
            const id = `${name}-${key}`;
            return (
              <div key={key} className="flex items-center gap-2">
                <label
                  htmlFor={id}
                  className={
                    side ? "text-[12.5px] capitalize text-muted" : "sr-only"
                  }
                >
                  <span className="sr-only">{f.label} </span>
                  {side}
                </label>
                <NumberInput
                  id={id}
                  className="w-28"
                  decimals={6}
                  negative
                  disabled={readOnly}
                  value={values[key] ?? null}
                  onChange={(value) => onChange({ ...values, [key]: value })}
                />
                {f.unit && (
                  <span className="text-[12.5px] text-muted">{f.unit}</span>
                )}
              </div>
            );
          })}
        </li>
      ))}
    </ul>
  );
}
