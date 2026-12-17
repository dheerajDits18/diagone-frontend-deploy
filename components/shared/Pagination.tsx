"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function usePaged<T>(rows: T[], pageSize = 10) {
  const [page, setPage] = React.useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const slice = rows.slice((current - 1) * pageSize, current * pageSize);
  return { page: current, pages, setPage, slice, total: rows.length, pageSize };
}

/** "Showing 1-10 of 30 items" with numbered pages, as in the design tables. */
export function Pagination({ page, pages, setPage, total, pageSize }: { page: number; pages: number; setPage: (n: number) => void; total: number; pageSize: number }) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-hairline px-3 py-2.5 text-[11.5px] text-subtle">
      <span className="num">
        Showing {from}-{to} of {total} items
      </span>
      <div className="flex items-center gap-1">
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setPage(n)}
            aria-current={n === page ? "page" : undefined}
            className={cn("num grid size-6 place-items-center rounded text-[12px]", n === page ? "bg-slate-200 font-semibold text-ink" : "text-ink hover:bg-slate-100")}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
