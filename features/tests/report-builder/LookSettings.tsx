"use client";

import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import { CheckRow } from "@/components/shared/Form";
import { cn } from "@/lib/utils";
import type { ReportPartStyle } from "@/types/domain";

interface LookProps {
  style: ReportPartStyle;
  onChange: (change: ReportPartStyle) => void;
}

/** A row of small buttons of which one is chosen. */
function Choices<T extends string | number | undefined>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; name: string; show: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-[12px] font-medium text-ink">{label}</p>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={o.name}
            type="button"
            aria-label={o.name}
            aria-pressed={o.value === value}
            title={o.name}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-2 text-[12px]",
              o.value === value
                ? "border-primary bg-primary-soft font-semibold text-primary"
                : "border-hairline text-muted hover:bg-slate-50",
            )}
          >
            {o.show}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AlignChoice({ style, onChange }: LookProps) {
  return (
    <Choices
      label="Position"
      value={style.align ?? "left"}
      onChange={(align) => onChange({ align })}
      options={[
        {
          value: "left",
          name: "Left",
          show: <AlignLeft className="size-3.5" />,
        },
        {
          value: "center",
          name: "Center",
          show: <AlignCenter className="size-3.5" />,
        },
        {
          value: "right",
          name: "Right",
          show: <AlignRight className="size-3.5" />,
        },
      ]}
    />
  );
}

const COLORS: [string | undefined, string, string][] = [
  [undefined, "Standard", "#101828"],
  ["#475467", "Gray", "#475467"],
  ["#0b6a9a", "Blue", "#0b6a9a"],
  ["#d92d20", "Red", "#d92d20"],
  ["#067647", "Green", "#067647"],
];

export function ColorChoice({ style, onChange }: LookProps) {
  return (
    <div className="space-y-1">
      <Choices
        label="Color"
        value={style.color}
        onChange={(color) => onChange({ color })}
        options={COLORS.map(([value, name, shown]) => ({
          value,
          name,
          show: (
            <span
              className="size-3.5 rounded-full"
              style={{ backgroundColor: shown }}
            />
          ),
        }))}
      />
      <label className="flex items-center gap-2 text-[12px] text-muted">
        <input
          type="color"
          value={style.color ?? "#101828"}
          onChange={(e) => onChange({ color: e.target.value })}
          className="h-6 w-8 cursor-pointer rounded border border-hairline bg-surface"
        />
        Another color
      </label>
    </div>
  );
}

/** Letter sizes in points. Undefined is the report's standard one for this kind of text. */
const SIZES = {
  text: [8, undefined, 12, 16],
  heading: [11, undefined, 17, 22],
};

export function LetterSettings({
  kind,
  style,
  onChange,
}: LookProps & { kind: keyof typeof SIZES }) {
  return (
    <>
      <Choices
        label="Size"
        value={style.size}
        onChange={(size) => onChange({ size })}
        options={["Small", "Normal", "Large", "Extra large"].map((name, i) => ({
          value: SIZES[kind][i],
          name,
          show: name,
        }))}
      />
      <AlignChoice style={style} onChange={onChange} />
      <ColorChoice style={style} onChange={onChange} />
      <CheckRow
        label="Bold"
        checked={style.bold ?? kind === "heading"}
        onChange={(bold) => onChange({ bold })}
      />
    </>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block space-y-1.5 text-[12px]">
      <span className="flex justify-between font-medium text-ink">
        {label}
        <span className="font-normal text-subtle">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#0b6a9a]"
      />
    </label>
  );
}
