import type { DraftSentence, TestFinding } from "@/types/domain";

/** The AI summary draft on the report page (AI1 to AI9). The API makes and checks it. */

export const NO_DRAFT = "No draft could be made. Write the summary yourself.";

/** The report fields a draft can be copied into. */
export type DraftField = "findingsSummary" | "recommendation";
export const DRAFT_FIELDS: { field: DraftField; label: string }[] = [
  { field: "findingsSummary", label: "Summary of findings" },
  { field: "recommendation", label: "Next step" },
];

/** The id of a test's section on the page. */
export const testSectionId = (orderTestId: string) => `test-${orderTestId}`;

export const draftText = (sentences: DraftSentence[]): string =>
  sentences.map((s) => s.text.trim()).join(" ");

/** True once any finding differs from the ones the draft was written from. */
export function isOutOfDate(
  draftedFrom: TestFinding[],
  now: TestFinding[],
): boolean {
  const read = (list: TestFinding[]) =>
    JSON.stringify(
      list
        .map((f) => [f.orderTestId, f.result, f.impression.trim()])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    );
  return read(draftedFrom) !== read(now);
}

/** What "Use this text" does: nothing when it is there already, and ask before replacing other text. */
export function copyAction(
  current: string,
  text: string,
): "done" | "copy" | "ask" {
  if (current.trim() === text) return "done";
  return current.trim() ? "ask" : "copy";
}
