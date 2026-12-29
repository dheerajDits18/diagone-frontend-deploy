import type { DiagnosisReport, OrderTest, TestFinding } from "@/types/domain";
import { hasPart } from "@/lib/report-parts";

/**
 * Which performed tests still have no finding. The API decides (`report-form.ts` there has the same
 * rule); this only tells the signer before they submit.
 */

/** Where the earlier fixed form holds a standard test's finding. Its other tests get an entry each. */
export const FIXED_FIELD = {
  CTSIB: "ctsibResult",
  Tymp: "tympResult",
  ABR: "abrResult",
  oVEMP: "ovempResult",
  ECochG: "ecochgImpression",
} as const satisfies Record<string, keyof DiagnosisReport>;

export const fixedField = (
  t: OrderTest,
): (typeof FIXED_FIELD)[keyof typeof FIXED_FIELD] | undefined =>
  Object.hasOwn(FIXED_FIELD, t.test.code)
    ? FIXED_FIELD[t.test.code as keyof typeof FIXED_FIELD]
    : undefined;

export const emptyFinding = (orderTestId: string): TestFinding => ({
  orderTestId,
  result: null,
  impression: "",
});

/** Whether the signer can write an impression: a company may leave it out of the test's report. */
export const hasImpression = (t: OrderTest, isFixedForm = false): boolean =>
  isFixedForm || !t.record || hasPart(t.record.wording, "impression");

/** Whether normal or abnormal must be chosen: the company asks for it, or nothing else can be entered. */
export const needsResult = (t: OrderTest, isFixedForm = false): boolean =>
  (t.record?.wording.resultRequired ?? true) || !hasImpression(t, isFixedForm);

export const isFindingMissing = (
  t: OrderTest,
  finding: TestFinding | undefined,
  isFixedForm = false,
): boolean =>
  !finding?.result &&
  (needsResult(t, isFixedForm) || !finding?.impression.trim());

/** The API's own words when it refuses to sign. */
export function missingFindingsMessage(
  tests: OrderTest[],
  before = "signing",
): string {
  const names = tests.map((t) => t.test.name);
  const list = [names.slice(0, -1).join(", "), names.at(-1)]
    .filter(Boolean)
    .join(" and ");
  return `Add a finding for ${list} before ${before}.`;
}
