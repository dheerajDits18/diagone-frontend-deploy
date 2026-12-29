"use client";

import * as React from "react";
import { limitText } from "@/lib/limits";
import { ownBlocks, standardName } from "@/lib/report-parts";
import type { ReportPart, TestContent } from "@/types/domain";
import { BlockView } from "./BlockView";

const Hint = ({ children }: { children: React.ReactNode }) => (
  <p className="italic text-subtle">{children}</p>
);

/** One part as the report prints it, with example data where the technician or doctor fills it in. */
export function PartView({
  part: p,
  content,
}: {
  part: ReportPart;
  content: TestContent;
}) {
  const { values, questions, report } = content.profile;
  const blocks = React.useMemo(() => ownBlocks(p), [p]);
  const title = p.title.trim() && (
    <p className="mb-1 font-semibold">{p.title}</p>
  );
  const row = (example: React.ReactNode) => (
    <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3">
      <span className="font-semibold text-muted">
        {p.title.trim() || standardName(p.kind)}
      </span>
      <span className="break-words">{example}</span>
    </div>
  );
  switch (p.kind) {
    case "about":
      return report.text.trim() ? (
        <>
          {title}
          <p className="whitespace-pre-wrap break-words">{report.text}</p>
        </>
      ) : (
        <Hint>
          Click to write a short note about this test. Not printed while empty.
        </Hint>
      );
    case "values":
      if (!values.length)
        return (
          <Hint>
            Measured values go here. This test has none yet, so nothing is
            printed.
          </Hint>
        );
      return (
        <>
          {title}
          <table className="w-full border-collapse text-left">
            <thead className="bg-surface-2 text-muted">
              <tr>
                {["Value", "Measured", "Normal limits"].map((h) => (
                  <th key={h} className="px-2 py-1 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {values.map((v) => (
                <tr key={v.id} className="border-b border-hairline">
                  <td className="px-2 py-1">{v.label || "No name"}</td>
                  <td className="px-2 py-1 text-subtle">
                    {v.sides === "left_right"
                      ? `Left: … Right: … ${v.unit}`
                      : `… ${v.unit}`}
                  </td>
                  <td className="px-2 py-1">
                    {v.limits[0]
                      ? limitText(v.limits[0], v.unit)
                      : "No limits set"}
                    {v.limits.length > 1 && (
                      <span className="text-subtle"> (depends on age)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      );
    case "answers":
      if (!questions.length)
        return (
          <Hint>
            Answers to this test&apos;s questions go here. It has none yet, so
            nothing is printed.
          </Hint>
        );
      return (
        <>
          {title}
          <ol className="space-y-1">
            {questions.map((q, i) => (
              <li key={q.id}>
                <p className="font-semibold">
                  {i + 1}. {q.prompt || "No question text"}
                </p>
                <p className="pl-4 text-subtle">Answer</p>
              </li>
            ))}
          </ol>
        </>
      );
    case "notes":
      return row("Example: the patient was comfortable during the test.");
    case "files":
      return row("example-result.pdf");
    case "result":
      return row("Normal or Abnormal");
    case "impression":
      return row(
        report.phrases.find((x) => x.trim()) ??
          "Example: the conclusion in words.",
      );
  }
  if (blocks.length) return <BlockView blocks={blocks} />;
  return (
    <Hint>
      {p.kind === "image"
        ? "Click to choose an image."
        : p.kind === "html"
          ? "Click to write your HTML."
          : "Click to write something here."}
    </Hint>
  );
}
