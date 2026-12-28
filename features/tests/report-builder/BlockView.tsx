"use client";

import * as React from "react";
import type { Block, TextBlock, Width } from "@/lib/report-html";
import { testBuilderApi } from "@/lib/test-builder-api";

/** Screen pixels for one point on paper, so the page here has about the proportions of the PDF. */
const SCALE = 1.3;
const px = (points: number) => `${points * SCALE}px`;
const widthOf = (w: Width) =>
  !w ? undefined : "percent" in w ? `${w.percent}%` : px(w.points);

/** Shows blocks the way the report prints them. Only their text and look are used, never any HTML. */
export function BlockView({ blocks }: { blocks: Block[] }) {
  return blocks.map((b, i) => {
    switch (b.kind) {
      case "text":
        return <TextView key={i} block={b} />;
      case "rule":
        return (
          <hr
            key={i}
            className="my-2 border-t border-hairline"
            style={{ borderColor: b.color ?? undefined }}
          />
        );
      case "space":
        return <div key={i} style={{ height: px(b.size) }} />;
      case "image":
        return (
          <div key={i} className="pb-1.5" style={{ textAlign: b.align }}>
            <ReportImage key={b.id} id={b.id} alt={b.alt} width={b.width} />
          </div>
        );
      case "table":
        return (
          <table key={i} className="mb-2 w-full border-collapse">
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((c, n) => (
                    <td
                      key={n}
                      colSpan={c.span}
                      className={
                        b.hasBorder
                          ? "border border-hairline p-1.5 align-top"
                          : "p-1.5 align-top"
                      }
                      style={{
                        width: widthOf(c.width),
                        backgroundColor: c.fill ?? undefined,
                      }}
                    >
                      <BlockView blocks={c.blocks} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
    }
  });
}

function TextView({ block: b }: { block: TextBlock }) {
  return (
    <p
      className="relative whitespace-pre-wrap break-words leading-[1.25]"
      style={{
        textAlign: b.align,
        paddingLeft: b.indent ? px(b.indent * 14) : undefined,
        paddingBottom: b.gapAfter ? px(b.gapAfter) : undefined,
      }}
    >
      {b.marker && (
        <span
          className="absolute"
          style={{ left: px((b.indent - 1) * 14 + 2), fontSize: px(9.5) }}
        >
          {b.marker}
        </span>
      )}
      {b.runs.map((r, i) => (
        <span
          key={i}
          style={{
            fontSize: px(r.size),
            fontWeight: r.bold ? 700 : undefined,
            fontStyle: r.italic ? "italic" : undefined,
            textDecoration: r.underline ? "underline" : undefined,
            color: r.color ?? undefined,
          }}
        >
          {r.text}
        </span>
      ))}
    </p>
  );
}

function ReportImage({
  id,
  alt,
  width,
}: {
  id: string;
  alt: string;
  width: Width;
}) {
  const [isMissing, setIsMissing] = React.useState(false);
  if (isMissing)
    return <span className="italic text-subtle">[Image not available]</span>;
  return (
    // The file needs the user's session and has any size, so Next's image service can't be used.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={testBuilderApi.reportImageUrl(id)}
      alt={alt}
      draggable={false}
      className="inline-block max-w-full"
      style={{ width: widthOf(width) }}
      onError={() => setIsMissing(true)}
    />
  );
}
