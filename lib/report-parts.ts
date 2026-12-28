import type {
  ReportPart,
  ReportPartKind,
  TestReportWording,
} from "@/types/domain";
import { BASE_SIZE, toBlocks, type Block, type HtmlNode } from "./report-html";

/** The parts filled from the order, in the standard order, with their names. Matches the API's report-parts.ts. */
const BUILT_IN = [
  ["about", "About this test"],
  ["values", "Measured values and limits"],
  ["answers", "Technician's answers"],
  ["notes", "Technician notes"],
  ["files", "Result files"],
  ["result", "Result"],
  ["impression", "Impression"],
] as const;
/** The parts a company adds itself: the same in every report of the test. */
const OWN = [
  ["text", "Text"],
  ["heading", "Heading"],
  ["image", "Image"],
  ["divider", "Line"],
  ["spacer", "Space"],
  ["html", "HTML code"],
] as const;
export type OwnPartKind = (typeof OWN)[number][0];
export type BuiltInPartKind = (typeof BUILT_IN)[number][0];

const NAMES = new Map<ReportPartKind, string>([...BUILT_IN, ...OWN]);

export const standardName = (kind: ReportPartKind) => NAMES.get(kind)!;
export const partName = (p: ReportPart) =>
  p.title.trim() || standardName(p.kind);
export const isOwn = (p: ReportPart) => OWN.some(([kind]) => kind === p.kind);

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

function htmlNodes(parent: Node): HtmlNode[] {
  return [...parent.childNodes].flatMap((n): HtmlNode[] => {
    if (n.nodeType === Node.TEXT_NODE) return [n.textContent ?? ""];
    if (!(n instanceof Element)) return [];
    const attrs = Object.fromEntries(
      [...n.attributes].map((a) => [a.name, a.value]),
    );
    return [{ tag: n.localName, attrs, children: htmlNodes(n) }];
  });
}

/**
 * What the report prints of a company's own HTML, by the same rules as the API. The code is only read:
 * a document made by DOMParser runs no scripts and loads nothing. Never put the code itself on a page.
 */
export function parseReportHtml(html: string) {
  const page = new DOMParser().parseFromString(html, "text/html");
  return toBlocks([...htmlNodes(page.head), ...htmlNodes(page.body)]);
}

/** What one of the company's own parts prints. Empty for a part that is filled from the order. */
export function ownBlocks({ kind, text, imageId, style }: ReportPart): Block[] {
  const { align = "left", size, bold, color = null, width = 100 } = style ?? {};
  switch (kind) {
    case "text":
    case "heading": {
      if (!text.trim()) return [];
      const run = {
        text,
        bold: bold ?? kind === "heading",
        italic: false,
        underline: false,
        color,
        size: size ?? (kind === "heading" ? 13 : BASE_SIZE),
      };
      return [
        {
          kind: "text",
          runs: [run],
          align,
          indent: 0,
          marker: "",
          gapAfter: 6,
        },
      ];
    }
    case "image":
      return imageId
        ? [
            {
              kind: "image",
              id: imageId,
              width: { percent: width },
              align,
              alt: "",
            },
          ]
        : [];
    case "divider":
      return [{ kind: "rule", color }];
    case "spacer":
      return [{ kind: "space", size: size ?? 16 }];
    case "html":
      return parseReportHtml(text).blocks;
    default:
      return [];
  }
}

const wordsOf = (blocks: Block[]): string =>
  blocks
    .map((b) => {
      if (b.kind === "text")
        return `${b.marker} ${b.runs.map((r) => r.text).join("")}`.trim();
      if (b.kind === "image") return b.alt ? `[Image: ${b.alt}]` : "[Image]";
      if (b.kind !== "table") return "";
      return b.rows
        .flat()
        .map((c) => wordsOf(c.blocks))
        .filter(Boolean)
        .join("\n");
    })
    .filter(Boolean)
    .join("\n");

/** The words a part adds to every report, without their look. */
export const partText = (p: ReportPart, w: TestReportWording) =>
  p.kind === "about" ? w.text : wordsOf(ownBlocks(p));
