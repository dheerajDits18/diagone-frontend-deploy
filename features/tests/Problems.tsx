import { Banner } from "@/components/shared/Section";
import type { DraftProblem } from "@/types/domain";

/** What is left to do before a saved draft can be published. */
export function Problems({
  problems,
  onOpen,
}: {
  problems: DraftProblem[];
  /** Goes to where a problem can be fixed. */
  onOpen?: (problem: DraftProblem) => void;
}) {
  if (!problems.length) return null;
  return (
    <Banner
      tone="info"
      title={`${problems.length} ${problems.length === 1 ? "thing" : "things"} to finish before publishing`}
    >
      <ul className="list-disc space-y-0.5 pl-4">
        {problems.map((p) => (
          <li key={p.field + p.message}>
            {onOpen ? (
              <button
                type="button"
                className="cursor-pointer text-left text-primary hover:underline"
                onClick={() => onOpen(p)}
              >
                {p.message}
              </button>
            ) : (
              p.message
            )}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-subtle">Checked when the draft is saved.</p>
    </Banner>
  );
}
