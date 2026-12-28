import type {
  ReportPart,
  ReportPartKind,
  TestReportWording,
} from "@/types/domain";

/** The built-in parts in the standard order, with their names. Matches the API's report-parts.ts. */
const BUILT_IN: [Exclude<ReportPartKind, "text">, string][] = [
  ["about", "About this test"],
  ["values", "Measured values and limits"],
  ["answers", "Technician's answers"],
  ["notes", "Technician notes"],
  ["files", "Result files"],
  ["result", "Result"],
  ["impression", "Impression"],
];
const NAMES = new Map<ReportPartKind, string>(BUILT_IN);

export const partName = (p: ReportPart) =>
  p.title.trim() || NAMES.get(p.kind) || "Text part";
export const standardName = (kind: ReportPartKind) => NAMES.get(kind);

export const standardParts = (): ReportPart[] =>
  BUILT_IN.map(([kind]) => ({
    id: kind,
    kind,
    title: "",
    text: "",
    isOn: true,
  }));

/** The parts of a test's section in print order. A version with no layout of its own has the standard one. */
export const reportParts = (w?: TestReportWording): ReportPart[] =>
  w?.parts ?? standardParts();

export const hasPart = (
  w: TestReportWording | undefined,
  kind: ReportPartKind,
) => reportParts(w).some((p) => p.kind === kind && p.isOn);
