"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Label + control + error, with "Optional" on the right like the design. */
export function Field({
  label,
  htmlFor,
  optional,
  error,
  children,
  className,
  hint,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  optional?: boolean;
  error?: string | null;
  children: React.ReactNode;
  className?: string;
  hint?: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={htmlFor}>{label}</Label>
        {optional && <span className="text-[11px] text-subtle">Optional</span>}
      </div>
      {React.isValidElement<{ "aria-describedby"?: string }>(children) &&
      error &&
      htmlFor
        ? React.cloneElement(children, {
            "aria-describedby": `${htmlFor}-error`,
          })
        : children}
      {hint && !error && <p className="text-[11px] text-subtle">{hint}</p>}
      <FieldError id={htmlFor ? `${htmlFor}-error` : undefined}>
        {error}
      </FieldError>
    </div>
  );
}

/** The message under a field. It slides in when it appears and is read out by screen readers. */
export function FieldError({
  id,
  children,
  className,
}: {
  id?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      id={id}
      role="alert"
      className={cn("animate-field-error text-[12px] text-rose-600", className)}
    >
      {children}
    </p>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-500"
        aria-hidden
      />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-8"
        aria-label={placeholder}
      />
    </div>
  );
}

/** Compact filter select: "Status: All". */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className={cn("w-auto min-w-36", className)}
        aria-label={label}
      >
        <span className="truncate">
          {label && <span className="text-ink">{label}: </span>}
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Two-column read-only rows: "Name    Burson ENT". */
export function InfoRows({
  rows,
  labelWidth = "w-32",
  className,
}: {
  rows: [React.ReactNode, React.ReactNode][];
  labelWidth?: string;
  className?: string;
}) {
  return (
    <dl className={cn("space-y-2 text-[12.5px]", className)}>
      {rows.map(([k, v], i) => (
        <div key={i} className="flex gap-3">
          <dt className={cn("shrink-0 font-medium text-ink", labelWidth)}>
            {k}
          </dt>
          <dd className="min-w-0 text-ink">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Yes / No radio pair. */
export function YesNo({
  name,
  value,
  onChange,
  disabled,
}: {
  name: string;
  value: string;
  onChange: (v: "yes" | "no") => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-5 text-[12.5px]" role="radiogroup">
      {(["yes", "no"] as const).map((v) => (
        <label
          key={v}
          className={cn(
            "inline-flex items-center gap-1.5",
            disabled ? "cursor-default" : "cursor-pointer",
          )}
        >
          <input
            type="radio"
            name={name}
            checked={value === v}
            disabled={disabled}
            onChange={() => onChange(v)}
            className="size-3.5 accent-[#0b6a9a]"
          />
          {v === "yes" ? "Yes" : "No"}
        </label>
      ))}
    </div>
  );
}

export function RadioGroup<T extends string>({
  name,
  value,
  onChange,
  options,
  disabled,
}: {
  name: string;
  value: T | "";
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  disabled?: boolean;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px]"
      role="radiogroup"
    >
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "inline-flex items-center gap-1.5",
            disabled ? "cursor-default" : "cursor-pointer",
          )}
        >
          <input
            type="radio"
            name={name}
            checked={value === o.value}
            disabled={disabled}
            onChange={() => onChange(o.value)}
            className="size-3.5 accent-[#0b6a9a]"
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** An on/off switch. */
export function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-4 w-7 shrink-0 rounded-full transition disabled:cursor-default",
        checked ? "bg-primary" : "bg-slate-300",
        disabled && "opacity-70",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-3 rounded-full bg-white shadow transition",
          checked ? "left-3.5" : "left-0.5",
        )}
      />
    </button>
  );
}

export function CheckRow({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex items-center gap-2 text-[12.5px]",
        disabled ? "cursor-default" : "cursor-pointer",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-3.5 rounded accent-[#0b6a9a]"
      />
      <span>{label}</span>
    </label>
  );
}

/** Light rich-text style box (toolbar is decorative in the mockup). */
export function NoteEditor({
  value,
  onChange,
  placeholder,
  id,
  rows = 5,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  id?: string;
  rows?: number;
}) {
  return (
    <div className="rounded-md border border-[#d0d5dd] bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-ring/50">
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="block w-full resize-y rounded-t-md px-3 py-2 text-[13px] outline-none placeholder:text-slate-400"
      />
      <div
        className="flex items-center gap-3 border-t border-hairline px-3 py-1.5 text-[12px] text-subtle"
        aria-hidden
      >
        <span className="underline">A</span>
        <span className="font-bold">B</span>
        <span className="italic">I</span>
        <span className="line-through">S</span>
        <span>≡</span>
        <span>☰</span>
        <span>⋮≡</span>
      </div>
    </div>
  );
}
