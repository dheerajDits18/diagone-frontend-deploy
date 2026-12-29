import type { DiagnosisReport } from "@/types/domain";

/**
 * P9: the two lines a report opens with. Only the signer writes them. The rules and words are the API's
 * (`openingLineProblems` in diagone-api's report-form.ts), which decides.
 */
export const OPENING_LINE_MAX = 300;

export type OpeningLineKey = "answer" | "recommendation";
export type OpeningLinesValue = Record<OpeningLineKey, string>;

export const OPENING_LINES: {
  key: OpeningLineKey;
  label: string;
  placeholder: string;
}[] = [
  {
    key: "answer",
    label: "Answer",
    placeholder: "Your conclusion, in one or two sentences",
  },
  {
    key: "recommendation",
    label: "Next step",
    placeholder: "What you recommend the referring doctor does",
  },
];

export const lineLength = (value: string): number => value.trim().length;

/** Why each line stops signing. A line that is fine is left out. */
export function openingLineErrors(
  value: OpeningLinesValue,
): Partial<Record<OpeningLineKey, string>> {
  const errors: Partial<Record<OpeningLineKey, string>> = {};
  for (const { key, label } of OPENING_LINES) {
    const length = lineLength(value[key]);
    if (!length) errors[key] = `Write the ${label} before signing.`;
    else if (length > OPENING_LINE_MAX)
      errors[key] =
        `Shorten the ${label} to ${OPENING_LINE_MAX} characters before signing. It has ${length}.`;
  }
  return errors;
}

/** A report signed before the Answer line existed. It is shown as it was signed. */
export const isSignedWithoutLines = (
  report: Pick<DiagnosisReport, "answer" | "finalizedAt"> | undefined,
): boolean => !!report?.finalizedAt && report.answer === undefined;
