"use client";
import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export const Tabs = TabsPrimitive.Root;

/** Segmented tabs (used for role pickers like Admin / Staff / Technician). */
export function TabsList({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        "inline-flex items-center gap-1 border-b border-hairline",
        className,
      )}
      {...props}
    />
  );
}
export function TabsTrigger({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "-mb-px inline-flex items-center gap-1.5 border-b-2 border-transparent px-[0.9rem] py-[0.7rem] text-sm font-semibold text-subtle transition hover:text-ink data-[state=active]:border-primary data-[state=active]:text-primary-text",
        className,
      )}
      {...props}
    />
  );
}
export function TabsContent({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={cn("mt-4 outline-none", className)}
      {...props}
    />
  );
}

/** Text tabs with the teal underline marker used across page headers. */
export function LineTabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: {
    value: T;
    label: React.ReactNode;
    done?: boolean;
    disabled?: boolean;
  }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "flex items-end gap-1 overflow-x-auto [scrollbar-width:none]",
        className,
      )}
    >
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={active}
            disabled={t.disabled}
            onClick={() => onChange(t.value)}
            className={cn(
              "relative inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap px-[0.9rem] text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40",
              active ? "text-primary-text" : "text-subtle hover:text-ink",
            )}
          >
            {t.label}
            {t.done && <span className="text-subtle">✓</span>}
            {active && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Vertical tab rail (Office, Practice detail, onboarding). */
export function RailTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: {
    value: T;
    label: React.ReactNode;
    right?: React.ReactNode;
    disabled?: boolean;
  }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <nav className="flex flex-row gap-1 overflow-x-auto border-b border-hairline pb-2 lg:w-44 lg:flex-col lg:border-b-0 lg:pb-0">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            disabled={t.disabled}
            onClick={() => onChange(t.value)}
            className={cn(
              "relative flex shrink-0 items-center justify-between gap-2 rounded-[11px] px-3 py-2 text-left text-sm font-medium transition disabled:cursor-not-allowed",
              active
                ? "bg-primary-soft font-semibold text-primary-text"
                : "text-subtle hover:bg-surface-2 hover:text-ink",
              t.disabled && "opacity-60",
            )}
          >
            <span>{t.label}</span>
            {t.right}
          </button>
        );
      })}
    </nav>
  );
}
