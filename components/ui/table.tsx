import * as React from "react";
import { cn } from "@/lib/utils";

export function Table({
  className,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table
        className={cn(
          "w-full caption-bottom border-separate border-spacing-0 text-[13px] text-muted",
          className,
        )}
        {...props}
      />
    </div>
  );
}
export function THead({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("text-left", className)} {...props} />;
}
export function TBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody
      className={cn(
        "[&>tr:not(:last-child)>td]:border-b [&>tr:not(:last-child)>td]:border-line-soft",
        className,
      )}
      {...props}
    />
  );
}
export function TR({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        "transition-colors [tbody>&]:hover:bg-surface-2",
        className,
      )}
      {...props}
    />
  );
}
export function TH({
  className,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "h-10 bg-surface-2 px-3 text-[11px] font-semibold uppercase tracking-[0.07em] text-subtle whitespace-nowrap first:rounded-l-[10px] last:rounded-r-[10px]",
        className,
      )}
      {...props}
    />
  );
}
export function TD({
  className,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cn("px-3 py-3 align-middle text-ink", className)}
      {...props}
    />
  );
}
