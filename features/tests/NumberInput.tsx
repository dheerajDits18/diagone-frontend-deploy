"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

const shown = (value: number | null, decimals: number, fixed?: boolean) =>
  value === null
    ? ""
    : fixed
      ? value.toFixed(decimals)
      : value.toLocaleString("en-US", {
          useGrouping: false,
          maximumFractionDigits: decimals,
        });

/**
 * A number typed as text, so scrolling over it never changes it. Characters that can't be part of the
 * number are ignored, and leaving the box shows exactly what is stored.
 */
export function NumberInput({
  value,
  onChange,
  decimals = 0,
  max,
  negative = false,
  fixed,
  ...props
}: Omit<
  React.ComponentProps<typeof Input>,
  "value" | "onChange" | "type" | "max"
> & {
  value: number | null;
  onChange: (value: number | null) => void;
  decimals?: number;
  max?: number;
  negative?: boolean;
  /** Always show every decimal, for money. */
  fixed?: boolean;
}) {
  const [text, setText] = React.useState<string | null>(null);
  const allowed = new RegExp(
    `^${negative ? "-?" : ""}\\d{0,9}${decimals ? `(\\.\\d{0,${decimals}})?` : ""}$`,
  );
  return (
    <Input
      {...props}
      type="text"
      inputMode={negative ? "text" : decimals ? "decimal" : "numeric"}
      autoComplete="off"
      value={text ?? shown(value, decimals, fixed)}
      onFocus={() => setText(shown(value, decimals, fixed))}
      onBlur={() => setText(null)}
      onChange={(e) => {
        const next = e.target.value.trim();
        if (!allowed.test(next)) return;
        const n = /\d/.test(next) ? Number(next) : null;
        if (n !== null && max !== undefined && n > max) return;
        setText(next);
        onChange(n);
      }}
    />
  );
}
