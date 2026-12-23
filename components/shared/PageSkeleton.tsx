import { Skeleton } from "@/components/ui/skeleton";

/**
 * Route-level loading skeleton. It follows the shape most screens share, so nothing jumps when the data
 * arrives: a white header strip (title, actions), a toolbar of search and filters, then a table card.
 */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade-in">
      <div className="flex items-center justify-between gap-4 border-b border-hairline bg-surface px-4 py-3.5 md:px-5">
        <Skeleton className="h-6 w-44" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-32" />
        </div>
      </div>
      <div className="space-y-4 p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-8 w-60 max-w-full" />
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-8 w-36" />
        </div>
        <div className="overflow-hidden rounded-card border border-hairline bg-surface">
          <div className="flex items-center gap-6 border-b border-hairline px-4 py-3">
            {[20, 28, 24, 16, 20].map((w, i) => (
              <Skeleton key={i} className="h-3.5" style={{ width: `${w}%` }} />
            ))}
          </div>
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center gap-6 border-b border-hairline px-4 py-3.5 last:border-b-0">
              {[20, 28, 24, 16].map((w, j) => (
                <Skeleton key={j} className="h-4" style={{ width: `${w}%` }} />
              ))}
              <Skeleton className="h-5 w-[12%] rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The white header strip every screen starts with. */
function HeaderStrip({ actions = 1 }: { actions?: number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-hairline bg-surface px-4 py-3.5 md:px-5">
      <Skeleton className="h-6 w-44" />
      <div className="flex gap-2">
        {Array.from({ length: actions }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-32" />
        ))}
      </div>
    </div>
  );
}

/** Bar-chart placeholder: bars of different heights on a baseline. */
function BarsSkeleton({ heights = [45, 70, 35, 85, 55] }: { heights?: number[] }) {
  return (
    <div className="flex h-24 items-end gap-3 border-b border-hairline pb-1">
      {heights.map((h, i) => (
        <Skeleton key={i} className="flex-1 rounded-b-none" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

function StatCardSkeleton() {
  return (
    <div className="rounded-card border border-hairline bg-surface p-4">
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="mt-4 h-8 w-24" />
      <Skeleton className="mt-3 h-3 w-2/3" />
      <div className="mt-4">
        <BarsSkeleton />
      </div>
    </div>
  );
}

/** Dashboards: header, a filter bar, a row of KPI cards, a table, then a row of chart cards. */
export function DashboardSkeleton({ filters = true }: { filters?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade-in">
      <HeaderStrip />
      {filters && (
        <div className="flex flex-wrap items-end gap-2 border-b border-hairline bg-surface px-4 py-3 md:px-5">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-16" />
        </div>
      )}
      <div className="space-y-4 p-4 md:p-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
        <div className="overflow-hidden rounded-card border border-hairline bg-surface">
          <div className="flex items-center justify-between px-4 py-3">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <TableSkeleton rows={4} />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-card border border-hairline bg-surface p-4">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="mx-auto mt-4 h-7 w-20" />
              <div className="mt-4">
                <BarsSkeleton heights={i === 2 ? [60, 60, 60] : [40, 65, 50, 80]} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Schedule: header, filter strip, calendar toolbar, a month grid, then the selected day's locations. */
export function ScheduleSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade-in">
      <HeaderStrip actions={0} />
      <div className="flex flex-wrap items-end gap-2 border-b border-hairline bg-surface px-4 py-3 md:px-5">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-8 w-16" />
      </div>
      <div className="space-y-4 p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="size-7" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="size-7" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="ml-auto h-8 w-56" />
          <Skeleton className="h-8 w-32" />
        </div>
        <div className="overflow-x-auto rounded-card border border-hairline bg-surface">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-5 border-b border-hairline px-3 py-2.5">
              {["a", "b", "c", "d", "e"].map((k) => (
                <Skeleton key={k} className="h-3.5 w-10" />
              ))}
            </div>
            {Array.from({ length: 5 }).map((_, w) => (
              <div key={w} className="grid grid-cols-5 divide-x divide-hairline border-b border-hairline last:border-b-0">
                {Array.from({ length: 5 }).map((_, d) => (
                  <div key={d} className="min-h-28 space-y-2 p-2.5">
                    <Skeleton className="h-4 w-6" />
                    <Skeleton className="h-3 w-4/5" />
                    <Skeleton className="h-3 w-3/5" />
                    <Skeleton className="mt-3 h-1.5 w-full rounded-full" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-card border border-hairline bg-surface">
          <div className="flex flex-wrap items-center gap-4 border-b border-hairline px-4 py-3">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="ml-auto h-7 w-36" />
          </div>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3 border-b border-hairline px-4 py-3 last:border-b-0 md:flex-row md:items-center">
              <div className="flex w-64 shrink-0 items-start gap-2">
                <Skeleton className="h-9 w-1" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 6 }).map((_, j) => (
                  <Skeleton key={j} className="h-7 w-16" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="space-y-0">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-t border-hairline px-4 py-3.5 first:border-t-0">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}
