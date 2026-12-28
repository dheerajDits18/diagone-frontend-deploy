"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/shared/Form";
import {
  partName,
  reportParts,
  standardName,
  standardParts,
} from "@/lib/report-parts";
import { cn, uid } from "@/lib/utils";
import type { ReportPart, TestReportWording } from "@/types/domain";
import { RowActions, moved } from "./RowActions";

const MAX_PARTS = 30;

/** Arranges the parts of a test's section in the report: order, names, on or off, and own texts. */
export function ReportPartsEditor({
  report,
  onChange,
  problem,
}: {
  report: TestReportWording;
  onChange: (change: Partial<TestReportWording>) => void;
  problem?: string;
}) {
  const parts = reportParts(report);
  const setParts = (next: ReportPart[]) => onChange({ parts: next });
  const change = (id: string, over: Partial<ReportPart>) =>
    setParts(parts.map((p) => (p.id === id ? { ...p, ...over } : p)));
  const own = parts.filter((p) => p.kind === "text");
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-medium text-ink">
        Parts of the report
      </legend>
      <p className="text-[12px] text-subtle">
        Printed in this order. A part with nothing to show is left out, and a
        declined test shows only why.
      </p>
      <ol className="divide-y divide-hairline rounded-md border border-hairline">
        {parts.map((p, i) => {
          const name = partName(p);
          const isOwn = p.kind === "text";
          return (
            <li key={p.id} className={cn("p-3", !p.isOn && "bg-slate-50/60")}>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  aria-label={`Show ${name}`}
                  checked={p.isOn}
                  disabled={p.kind === "result" && p.isOn}
                  onChange={(e) => change(p.id, { isOn: e.target.checked })}
                  className="size-3.5 shrink-0 rounded accent-[#0b6a9a]"
                />
                <Input
                  aria-label={`Name of ${name}`}
                  maxLength={120}
                  value={p.title}
                  placeholder={
                    standardName(p.kind) ?? "Name, such as Method (optional)"
                  }
                  onChange={(e) => change(p.id, { title: e.target.value })}
                />
                <RowActions
                  name={name}
                  index={i}
                  count={parts.length}
                  onMove={(by) => setParts(moved(parts, i, by))}
                  onRemove={() => setParts(parts.filter((x) => x.id !== p.id))}
                  cannotRemove={
                    isOwn
                      ? undefined
                      : p.kind === "result"
                        ? "The result is always in the report"
                        : "Turn it off to leave it out"
                  }
                />
              </div>
              {(isOwn || p.kind === "about") && p.isOn && (
                <Textarea
                  aria-label={`Text of ${name}`}
                  className="mt-2"
                  rows={3}
                  maxLength={4000}
                  value={isOwn ? p.text : report.text}
                  placeholder={
                    isOwn
                      ? "The same text in every report"
                      : "What the test measures (optional)"
                  }
                  onChange={(e) =>
                    isOwn
                      ? change(p.id, { text: e.target.value })
                      : onChange({ text: e.target.value })
                  }
                />
              )}
              {p.kind === "result" && (
                <p className="mt-1 pl-6 text-[12px] text-subtle">
                  Always in the report. Only the doctor chooses it.
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <FieldError>{problem}</FieldError>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline-primary"
          size="sm"
          disabled={parts.length >= MAX_PARTS}
          onClick={() =>
            setParts([
              ...parts,
              { id: uid("p"), kind: "text", title: "", text: "", isOn: true },
            ])
          }
        >
          <Plus /> Add a text part
        </Button>
        {report.parts && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              // Texts the company wrote are kept, at the end.
              onChange({
                parts: own.length ? [...standardParts(), ...own] : undefined,
              })
            }
          >
            Use the standard layout
          </Button>
        )}
      </div>
    </fieldset>
  );
}
