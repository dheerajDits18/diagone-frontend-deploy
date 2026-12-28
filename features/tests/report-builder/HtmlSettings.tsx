"use client";

import * as React from "react";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { parseReportHtml } from "@/lib/report-parts";
import { ImageUpload } from "./ImageUpload";

const MAX_CODE = 10_000;
const EXAMPLES = [
  {
    name: "Two columns",
    code: `<table>
  <tr>
    <td width="50%"><b>Left side</b><br>Your text here.</td>
    <td width="50%"><b>Right side</b><br>Your text here.</td>
  </tr>
</table>`,
  },
  {
    name: "Table",
    code: `<table border="1">
  <tr bgcolor="#f3f6f8"><th>Name</th><th>Meaning</th></tr>
  <tr><td>Gain</td><td>Eye speed divided by head speed</td></tr>
</table>`,
  },
  {
    name: "List",
    code: `<ul>
  <li>First point</li>
  <li>Second point</li>
</ul>`,
  },
];

/** The code of an HTML part, with examples to start from and a list of what the report can't print. */
export function HtmlSettings({
  code,
  onChange,
}: {
  code: string;
  onChange: (code: string) => void;
}) {
  const box = React.useRef<HTMLTextAreaElement>(null);
  const { ignored } = React.useMemo(() => parseReportHtml(code), [code]);
  /** Puts code where the cursor is. */
  const insert = (piece: string) => {
    const at = box.current?.selectionEnd ?? code.length;
    onChange(
      `${code.slice(0, at)}${at ? "\n" : ""}${piece}${code.slice(at)}`.slice(
        0,
        MAX_CODE,
      ),
    );
  };
  return (
    <>
      <Field
        label="Your HTML"
        htmlFor="part-html"
        hint="The page beside this shows the result as you type."
      >
        <Textarea
          ref={box}
          id="part-html"
          rows={12}
          maxLength={MAX_CODE}
          spellCheck={false}
          className="font-mono text-[12px]"
          value={code}
          placeholder="<p>Your <b>text</b></p>"
          onChange={(e) => onChange(e.target.value)}
        />
      </Field>
      {ignored.length > 0 && (
        <div
          role="status"
          className="rounded-md border border-amber-200 bg-[#fdf0d5] p-2.5 text-[12px] text-ink"
        >
          <p className="font-semibold">The report can&apos;t print these</p>
          <p className="break-words">{ignored.join(", ")}</p>
          <p className="mt-1 text-muted">
            They are left out. The rest is printed.
          </p>
        </div>
      )}
      <div className="space-y-1.5">
        <p className="text-[12px] font-medium text-ink">Add an example</p>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((e) => (
            <Button
              key={e.name}
              size="sm"
              variant="outline"
              onClick={() => insert(e.code)}
            >
              {e.name}
            </Button>
          ))}
        </div>
      </div>
      <ImageUpload
        label="Add an image"
        onUploaded={(id) => insert(`<img src="image:${id}" width="50%">`)}
      />
      <details className="text-[12px] text-muted">
        <summary className="cursor-pointer font-medium text-ink">
          What can I use?
        </summary>
        <p className="mt-1">
          Headings, paragraphs, bold, italic, underline, lists, lines, tables
          and images you upload here. Styles: color, background-color (in
          tables), font-size, text-align and width.
        </p>
        <p className="mt-1">
          Not scripts, links or images from other websites, because the report
          holds patient data.
        </p>
      </details>
    </>
  );
}
