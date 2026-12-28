"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { CheckRow, Field, FieldError } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  standardName,
  type BuiltInPartKind,
  type OwnPartKind,
} from "@/lib/report-parts";
import type {
  ReportPart,
  ReportPartStyle,
  TestReportWording,
} from "@/types/domain";
import { HtmlSettings } from "./HtmlSettings";
import { ImageUpload } from "./ImageUpload";
import {
  AlignChoice,
  ColorChoice,
  LetterSettings,
  Slider,
} from "./LookSettings";
import { BUILT_IN_INFO, FILLED_BY, OWN_INFO } from "./part-info";

/** The frame of the settings panel: what is being changed, and the way back. */
export function SettingsPanel({
  title,
  about,
  onClose,
  children,
}: {
  title: string;
  about: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div role="region" aria-label={`${title} settings`} className="space-y-4">
      <div>
        <Button
          variant="link"
          className="mb-2 h-auto px-0 text-[12px]"
          onClick={onClose}
        >
          <ArrowLeft className="!size-3.5" /> Back to all parts
        </Button>
        <h3 className="text-[13.5px] font-semibold text-ink">{title}</h3>
        <p className="mt-0.5 text-[12px] text-muted">{about}</p>
      </div>
      {children}
    </div>
  );
}

export function PartSettings({
  part: p,
  report,
  position,
  phrasesProblem,
  onChange,
  onReport,
  onMove,
  onCopy,
  onRemove,
  onOpen,
  onClose,
}: {
  part: ReportPart;
  report: TestReportWording;
  position: { isFirst: boolean; isLast: boolean };
  phrasesProblem?: string;
  onChange: (change: Partial<ReportPart>) => void;
  onReport: (change: Partial<TestReportWording>) => void;
  onMove: (by: -1 | 1) => void;
  /** Left out when the part can't be copied. */
  onCopy?: () => void;
  /** Left out when the part must stay. */
  onRemove?: () => void;
  onOpen: (section: "values" | "questions") => void;
  onClose: () => void;
}) {
  const style = p.style ?? {};
  const setStyle = (change: ReportPartStyle) =>
    onChange({ style: { ...style, ...change } });
  const own = OWN_INFO[p.kind as OwnPartKind];
  const builtIn = BUILT_IN_INFO[p.kind as BuiltInPartKind];
  return (
    <SettingsPanel
      title={standardName(p.kind)}
      about={own ? own.about : `${FILLED_BY[builtIn.by]}. ${builtIn.about}`}
      onClose={onClose}
    >
      {p.kind === "about" && (
        <TextField
          value={report.text}
          onChange={(text) => onReport({ text })}
          placeholder="Such as: All six canals were tested."
        />
      )}
      {(p.kind === "text" || p.kind === "heading") && (
        <>
          <TextField
            value={p.text}
            rows={p.kind === "heading" ? 2 : 6}
            onChange={(text) => onChange({ text })}
            placeholder={p.kind === "heading" ? "Such as: Method" : undefined}
          />
          <LetterSettings kind={p.kind} style={style} onChange={setStyle} />
        </>
      )}
      {p.kind === "image" && (
        <>
          <ImageUpload
            label={p.imageId ? "Change the image" : "Choose an image"}
            onUploaded={(imageId) => onChange({ imageId })}
          />
          <Slider
            label="Width"
            unit="% of the page"
            min={5}
            max={100}
            value={style.width ?? 100}
            onChange={(width) => setStyle({ width })}
          />
          <AlignChoice style={style} onChange={setStyle} />
        </>
      )}
      {p.kind === "divider" && (
        <ColorChoice style={style} onChange={setStyle} />
      )}
      {p.kind === "spacer" && (
        <Slider
          label="Height"
          unit=" points"
          min={6}
          max={72}
          value={style.size ?? 16}
          onChange={(size) => setStyle({ size })}
        />
      )}
      {p.kind === "html" && (
        <HtmlSettings code={p.text} onChange={(text) => onChange({ text })} />
      )}

      {(builtIn || (p.kind === "text" && p.title)) && (
        <Field
          label="Name in the report"
          htmlFor="part-title"
          optional
          hint={
            /^(notes|files|result|impression)$/.test(p.kind)
              ? `Leave empty to use "${standardName(p.kind)}".`
              : "Leave empty for no name above it."
          }
        >
          <Input
            id="part-title"
            maxLength={120}
            value={p.title}
            onChange={(e) => onChange({ title: e.target.value })}
          />
        </Field>
      )}
      {(p.kind === "values" || p.kind === "answers") && (
        <Button
          variant="link"
          className="px-0 text-[12px]"
          onClick={() => onOpen(p.kind === "values" ? "values" : "questions")}
        >
          {p.kind === "values"
            ? "Change the values and limits"
            : "Change the questions"}
        </Button>
      )}
      {p.kind === "result" && (
        <CheckRow
          label="The doctor must choose normal or abnormal before signing"
          checked={report.resultRequired}
          onChange={(resultRequired) => onReport({ resultRequired })}
        />
      )}
      {p.kind === "impression" && (
        <Phrases
          phrases={report.phrases}
          problem={phrasesProblem}
          onChange={(phrases) => onReport({ phrases })}
        />
      )}

      <div className="flex flex-wrap gap-1.5 border-t border-hairline pt-3">
        <Button
          size="sm"
          variant="outline"
          disabled={position.isFirst}
          onClick={() => onMove(-1)}
        >
          <ArrowUp /> Move up
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={position.isLast}
          onClick={() => onMove(1)}
        >
          <ArrowDown /> Move down
        </Button>
        {onCopy && (
          <Button size="sm" variant="outline" onClick={onCopy}>
            <Copy /> Copy
          </Button>
        )}
        {onRemove && (
          <Button size="sm" variant="destructive-outline" onClick={onRemove}>
            <Trash2 /> {own ? "Delete" : "Leave out"}
          </Button>
        )}
      </div>
    </SettingsPanel>
  );
}

function TextField({
  value,
  onChange,
  rows = 6,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <Field label="Text" htmlFor="part-text">
      <Textarea
        id="part-text"
        rows={rows}
        maxLength={4000}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function Phrases({
  phrases,
  problem,
  onChange,
}: {
  phrases: string[];
  problem?: string;
  onChange: (phrases: string[]) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-medium text-ink">
        Ready-made sentences
      </legend>
      <p className="text-[12px] text-subtle">
        The doctor can add one with a click instead of typing it. Nothing is
        chosen for them.
      </p>
      {phrases.map((p, i) => (
        <div key={i} className="flex items-start gap-1">
          <Textarea
            aria-label={`Sentence ${i + 1}`}
            className="min-h-14"
            rows={2}
            maxLength={1000}
            value={p}
            onChange={(e) =>
              onChange(phrases.map((x, j) => (j === i ? e.target.value : x)))
            }
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove sentence ${i + 1}`}
            onClick={() => onChange(phrases.filter((_, j) => j !== i))}
          >
            <X />
          </Button>
        </div>
      ))}
      <FieldError>{problem}</FieldError>
      <Button
        variant="outline"
        size="sm"
        disabled={phrases.length >= 40}
        onClick={() => onChange([...phrases, ""])}
      >
        <Plus /> Add sentence
      </Button>
    </fieldset>
  );
}
