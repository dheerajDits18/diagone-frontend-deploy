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
