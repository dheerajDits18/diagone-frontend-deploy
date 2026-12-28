"use client";

import * as React from "react";
import { Plus, Ruler, X } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  CheckRow,
  Field,
  FieldError,
  RadioGroup,
} from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import type { AgeLimit, DraftProblem, MeasuredValue } from "@/types/domain";
import { cn, uid } from "@/lib/utils";
import { NumberInput } from "@/components/shared/NumberInput";
import { RowActions, moved } from "./RowActions";

const MAX_VALUES = 60;
const MAX_RANGES = 30;
const MAX_AGE = 130;

/** The numbers the technician records for a test, and their normal limits for each age range. */
export function ValuesEditor({
  values,
  onChange,
  saved,
  problems,
}: {
  values: MeasuredValue[];
  onChange: (values: MeasuredValue[]) => void;
  /** The list as last saved. A problem such as `values.3` is about the fourth value in it. */
  saved: MeasuredValue[];
  problems: DraftProblem[];
}) {
  const add = () =>
    onChange([
      ...values,
      {
        id: uid("v"),
        label: "",
        unit: "",
        sides: "single",
        required: true,
        limits: [],
      },
    ]);
  return (
    <div className="space-y-3">
      <p className="max-w-2xl text-[12.5px] text-muted">
        Diagone shows each number beside its limits and never says whether it is
        normal. Only the doctor decides that. The patient&apos;s age on the day
        of the visit chooses the limits.
      </p>
      {values.length === 0 && (
        <EmptyState
          compact
          icon={Ruler}
          title="No measured values yet"
          body="Add a value for each number the technician records, such as gain or a percentage."
        />
      )}
      {values.map((v, i) => (
        <ValueCard
          key={v.id}
          value={v}
          index={i}
          count={values.length}
          problems={problems.filter(
            (p) =>
              p.field.split(".")[1] ===
              `${saved.findIndex((x) => x.id === v.id)}`,
          )}
          onChange={(next) =>
            onChange(values.map((x) => (x.id === v.id ? next : x)))
          }
          onMove={(by) => onChange(moved(values, i, by))}
          onRemove={() => onChange(values.filter((x) => x.id !== v.id))}
        />
      ))}
      <Button
        variant="outline-primary"
        onClick={add}
        disabled={values.length >= MAX_VALUES}
      >
        <Plus /> Add measured value
      </Button>
    </div>
  );
}

function ValueCard({
  value: v,
  index,
  count,
  problems,
  onChange,
  onMove,
  onRemove,
}: {
  value: MeasuredValue;
  index: number;
  count: number;
  problems: DraftProblem[];
  onChange: (value: MeasuredValue) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <section
      aria-label={v.label || `Value ${index + 1}`}
      className={cn(
        "space-y-3 rounded-md border p-3",
        problems.length ? "border-rose-300" : "border-hairline",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <Field label="Name" htmlFor={`${v.id}-label`}>
            <Input
              id={`${v.id}-label`}
              maxLength={120}
              value={v.label}
              placeholder="Horizontal gain"
              autoFocus={!v.label}
              onChange={(e) => onChange({ ...v, label: e.target.value })}
            />
          </Field>
          <Field label="Unit" htmlFor={`${v.id}-unit`} optional>
            <Input
              id={`${v.id}-unit`}
              maxLength={30}
              value={v.unit}
              placeholder="%"
              onChange={(e) => onChange({ ...v, unit: e.target.value })}
            />
          </Field>
        </div>
        <RowActions
          name={v.label || `value ${index + 1}`}
          index={index}
          count={count}
          onMove={onMove}
          onRemove={onRemove}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
        <RadioGroup
          name={`${v.id}-sides`}
          value={v.sides}
          onChange={(sides) => onChange({ ...v, sides })}
          options={[
            { value: "single", label: "One number" },
            { value: "left_right", label: "Left and right" },
          ]}
        />
        <CheckRow
          label="Must be recorded"
          checked={v.required}
          onChange={(required) => onChange({ ...v, required })}
        />
      </div>
      <Limits
        limits={v.limits}
        name={v.label || `value ${index + 1}`}
        onChange={(limits) => onChange({ ...v, limits })}
      />
      {problems.map((p) => (
        <FieldError key={p.message}>{p.message}</FieldError>
      ))}
    </section>
  );
}

function Limits({
  limits,
  name,
  onChange,
}: {
  limits: AgeLimit[];
  name: string;
  onChange: (limits: AgeLimit[]) => void;
}) {
  const set = (i: number, change: Partial<AgeLimit>) =>
    onChange(limits.map((l, j) => (j === i ? { ...l, ...change } : l)));
  const add = () => {
    // Starts where the oldest range ends, so ranges don't overlap.
    const last = Math.max(-1, ...limits.map((l) => l.toAge ?? l.fromAge));
    onChange([
      ...limits,
      {
        fromAge: Math.min(last + 1, MAX_AGE),
        toAge: null,
        low: null,
        high: null,
        note: "",
      },
    ]);
  };
  return (
    <div className="space-y-2">
      <h4 className="text-[13px] font-medium text-ink">Normal limits by age</h4>
      {limits.length === 0 ? (
        <p className="text-[12px] text-subtle">
          None yet. The doctor will see &quot;No limits set for this age&quot;.
        </p>
      ) : (
        <Table className="min-w-[36rem]">
          <THead>
            <TR>
              <TH className="w-20">From age</TH>
              <TH className="w-24">To age</TH>
              <TH className="w-28">Lowest</TH>
              <TH className="w-28">Highest</TH>
              <TH>Note</TH>
              <TH className="w-8" />
            </TR>
          </THead>
          <TBody>
            {limits.map((l, i) => {
              const label = (what: string) =>
                `${what}, ${name}, age range ${i + 1}`;
              return (
                <TR key={i}>
                  <TD className="py-1.5 pl-0">
                    <NumberInput
                      aria-label={label("From age")}
                      value={l.fromAge}
                      max={MAX_AGE}
                      onChange={(n) => set(i, { fromAge: n ?? 0 })}
                    />
                  </TD>
                  <TD className="py-1.5">
                    <NumberInput
                      aria-label={label("To age")}
                      placeholder="No end"
                      value={l.toAge}
                      max={MAX_AGE}
                      onChange={(toAge) => set(i, { toAge })}
                    />
                  </TD>
                  <TD className="py-1.5">
                    <NumberInput
                      aria-label={label("Lowest")}
                      placeholder="None"
                      decimals={6}
                      negative
                      value={l.low}
                      onChange={(low) => set(i, { low })}
                    />
                  </TD>
                  <TD className="py-1.5">
                    <NumberInput
                      aria-label={label("Highest")}
                      placeholder="None"
                      decimals={6}
                      negative
                      value={l.high}
                      onChange={(high) => set(i, { high })}
                    />
                  </TD>
                  <TD className="py-1.5">
                    <Input
                      aria-label={label("Note")}
                      placeholder="Source or comment"
                      maxLength={300}
                      value={l.note}
                      onChange={(e) => set(i, { note: e.target.value })}
                    />
                  </TD>
                  <TD className="py-1.5 pr-0">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove age range ${i + 1} of ${name}`}
                      onClick={() => onChange(limits.filter((_, j) => j !== i))}
                    >
                      <X />
                    </Button>
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      )}
      <Button
        variant="outline"
        size="sm"
        onClick={add}
        disabled={limits.length >= MAX_RANGES}
      >
        <Plus /> Add age range
      </Button>
      {limits.length > 0 && (
        <p className="text-[12px] text-subtle">
          Ages are whole years and both ends count: 0 to 17, then 18 to 64.{" "}
          Leave &quot;To age&quot; empty for no upper age.
        </p>
      )}
    </div>
  );
}
