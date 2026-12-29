import type { AuditEvent } from "@/types/domain";
import { fmtStamp } from "@/lib/dates";
import { LogoMark } from "@/components/layout/Logo";
import { History } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";

/** Activity rows: avatar, actor in blue, what happened, timestamp on the right. */
export function ActivityFeed({
  events,
  empty = "No activity yet.",
  limit,
  className,
}: {
  events: AuditEvent[];
  empty?: string;
  limit?: number;
  className?: string;
}) {
  const list = limit ? events.slice(0, limit) : events;
  if (!list.length) return <EmptyState compact icon={History} title={empty} />;
  return (
    <ul className={cn("space-y-2", className)}>
      {list.map((e) => {
        const system = e.actorRole === "System";
        return (
          <li
            key={e.id}
            className="rounded-md border border-hairline bg-surface px-3 py-2.5"
          >
            <div className="flex items-start gap-2.5">
              {system ? (
                <LogoMark className="mt-0.5 size-5" />
              ) : (
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[10px] font-semibold text-primary-text">
                  {e.actorName.replace("Dr. ", "")[0]}
                </span>
              )}
              <div className="min-w-0 flex-1 text-[12.5px]">
                <p>
                  <span className="font-medium text-primary">
                    {e.actorName}
                  </span>{" "}
                  <span className="text-ink">{e.action.toLowerCase()}</span>
                  {e.entityId && (
                    <span className="text-ink"> · {e.entityId}</span>
                  )}
                </p>
                {e.detail && (
                  <p className="mt-0.5 text-[12px] text-muted">{e.detail}</p>
                )}
              </div>
              <span className="num shrink-0 text-[11px] text-subtle">
                {fmtStamp(e.at)}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
