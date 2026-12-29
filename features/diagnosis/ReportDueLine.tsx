import type { ResultsSubmission } from "@/types/domain";
import { Pill } from "@/components/shared/StatusPill";
import { fmtStamp, fmtUS } from "@/lib/dates";

/** When the results came in and when the report is due, for the person who signs it. */
export function ReportDueLine({ results }: { results: ResultsSubmission }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-subtle">
      <span>
        Results submitted {fmtStamp(results.submittedAt)} by{" "}
        {results.submittedBy}. Report due {fmtUS(results.dueDate)}.
      </span>
      {results.dueStatus === "overdue" && <Pill tone="rose">Overdue</Pill>}
      {results.dueStatus === "due_soon" && <Pill tone="amber">Due soon</Pill>}
    </p>
  );
}
