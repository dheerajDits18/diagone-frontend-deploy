"use client";

import * as React from "react";
import { GripVertical, Plus } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  isOwn,
  partName,
  reportParts,
  standardName,
  standardParts,
  type BuiltInPartKind,
  type OwnPartKind,
} from "@/lib/report-parts";
import { cn, uid } from "@/lib/utils";
import type {
  DraftProblem,
  ReportPart,
  TestContent,
  TestReportWording,
} from "@/types/domain";
import { ReportPreviewButton } from "../ReportPreviewButton";
import { BUILT_IN_INFO, FILLED_BY, OWN_INFO } from "./part-info";
import { PartSettings, SettingsPanel } from "./PartSettings";
import { PartView } from "./PartView";

const MAX_PARTS = 30;
/** The test's name at the top is chosen like a part, but is always first. */
const HEADING = "report-heading";

const BADGE = {
  you: "bg-surface-2 text-muted",
  technician: "bg-sky-100 text-sky-800",
  doctor: "bg-amber-100 text-amber-900",
};

/** What is being dragged: a part on the page, or a new one from the list. */
type Dragged = { id: string } | { kind: OwnPartKind };

/**
 * The report template of a test (TB4), built on the page itself: click a part to change it, drag it to
 * move it, or add one from the list. Everything that can be dragged can also be done with buttons.
 */
export function ReportBuilder({
  testId,
  content,
  onChange,
  problems,
  onOpen,
}: {
  testId: string;
  content: TestContent;
  onChange: (content: TestContent) => void;
  problems: DraftProblem[];
  /** Opens another section of the test. */
  onOpen: (section: "values" | "questions") => void;
}) {
  const { report } = content.profile;
  const parts = reportParts(report);
  const shown = parts.filter((p) => p.isOn);
  const leftOut = parts.filter((p) => !p.isOn);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [dragged, setDragged] = React.useState<Dragged | null>(null);
  /** Where a dragged part would land among the shown ones. */
  const [dropAt, setDropAt] = React.useState<number | null>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const problemAt = (field: string) =>
    problems.find((p) => p.field === field)?.message;

  // An upload or an "Undo" can finish after other changes: it must work on what is there by then.
  const latest = React.useRef(content);
  React.useEffect(() => {
    latest.current = content;
  });
  const setReport = (change: Partial<TestReportWording>) => {
    const { profile } = latest.current;
    onChange({
      ...latest.current,
      profile: { ...profile, report: { ...profile.report, ...change } },
    });
  };
  const setParts = (change: (parts: ReportPart[]) => ReportPart[]) =>
    setReport({ parts: change(reportParts(latest.current.profile.report)) });
  const changePart = (id: string, over: Partial<ReportPart>) =>
    setParts((all) => all.map((p) => (p.id === id ? { ...p, ...over } : p)));

  // On a small screen the settings are above the page, out of sight.
  React.useEffect(() => {
    if (selected && window.innerWidth < 1024)
      panel.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [selected]);

  /** Puts a part in front of the shown part at `index`, or last. */
  const place = (part: ReportPart, index: number) =>
    setParts((all) => {
      const before = all.filter((p) => p.isOn)[index];
      if (before?.id === part.id) return all;
      const rest = all.filter((p) => p.id !== part.id);
      const at = before ? rest.findIndex((p) => p.id === before.id) : -1;
      return at < 0
        ? [...rest, { ...part, isOn: true }]
        : [...rest.slice(0, at), { ...part, isOn: true }, ...rest.slice(at)];
    });
  const isFull = parts.length >= MAX_PARTS;
  const add = (kind: OwnPartKind, index = shown.length) => {
    if (isFull) return;
    const id = uid("p");
    place({ id, kind, title: "", text: "", isOn: true }, index);
    setSelected(id);
  };
  const copy = (p: ReportPart) => {
    const id = uid("p");
    place({ ...p, id }, shown.indexOf(p) + 1);
    setSelected(id);
  };
  const remove = (p: ReportPart) => {
    const index = shown.indexOf(p);
    setSelected(null);
    if (!isOwn(p)) return changePart(p.id, { isOn: false });
    setParts((all) => all.filter((x) => x.id !== p.id));
    toast(`${standardName(p.kind)} deleted`, {
      action: { label: "Undo", onClick: () => place(p, index) },
    });
  };

  const endDrag = () => {
    setDragged(null);
    setDropAt(null);
  };
  const drop = () => {
    if (dragged && dropAt !== null) {
      if ("kind" in dragged) add(dragged.kind, dropAt);
      else {
        const part = parts.find((p) => p.id === dragged.id);
        if (part) place(part, dropAt);
      }
    }
    endDrag();
  };
  const drag = (what: Dragged) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = "copyMove";
      // Firefox drags nothing without data.
      e.dataTransfer.setData("text/plain", "");
      setDragged(what);
    },
    onDragEnd: endDrag,
  });
  /** Clicking, or Enter and Space, on something of the page. */
  const pick = (id: string, name: string) => ({
    role: "button",
    tabIndex: 0,
    "aria-label": `Change ${name}`,
    "aria-pressed": selected === id,
    onClick: () => setSelected(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      setSelected(id);
    },
  });

  const current = shown.find((p) => p.id === selected);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[12.5px] text-muted">
          This is how the test looks in the patient&apos;s report. Click
          anything on the page to change it, or drag it to move it.
        </p>
        <ReportPreviewButton testId={testId} content={content} />
      </div>
      <div
        className={cn(
          "grid items-start gap-4",
          current?.kind === "html"
            ? "lg:grid-cols-[23rem_minmax(0,1fr)]"
            : "lg:grid-cols-[17rem_minmax(0,1fr)]",
        )}
      >
        <div
          ref={panel}
          className="scroll-mt-14 rounded-md border border-hairline p-4 lg:sticky lg:top-14 lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto"
        >
          {selected === HEADING ? (
            <SettingsPanel
              title="Name of the test"
              about="The title of this test in the report."
              onClose={() => setSelected(null)}
            >
              <Field
                label="Name in the report"
                htmlFor="report-heading"
                error={
                  report.heading.trim() ? null : problemAt("report.heading")
                }
              >
                <Input
                  id="report-heading"
                  maxLength={160}
                  value={report.heading}
                  onChange={(e) => setReport({ heading: e.target.value })}
                />
              </Field>
            </SettingsPanel>
          ) : current ? (
            <PartSettings
              // A new panel for each part, so nothing typed or shown carries over.
              key={current.id}
              part={current}
              report={report}
              position={{
                isFirst: current === shown[0],
                isLast: current === shown.at(-1),
              }}
              phrasesProblem={problemAt("report.phrases")}
              onChange={(over) => changePart(current.id, over)}
              onReport={setReport}
              onMove={(by) => {
                const at = shown.indexOf(current);
                place(current, by < 0 ? at - 1 : at + 2);
              }}
              onCopy={
                isOwn(current) && !isFull ? () => copy(current) : undefined
              }
              onRemove={
                current.kind === "result" ? undefined : () => remove(current)
              }
              onOpen={onOpen}
              onClose={() => setSelected(null)}
            />
          ) : (
            <div className="space-y-5">
              <div>
                <h3 className="text-[13.5px] font-semibold text-ink">
                  Add to the report
                </h3>
                <p className="mt-0.5 text-[12px] text-muted">
                  {isFull
                    ? `A report can have up to ${MAX_PARTS} parts. Delete one to add another.`
                    : "Drag one onto the page, or click it to add it at the end."}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {(Object.keys(OWN_INFO) as OwnPartKind[]).map((kind) => {
                    const { icon: Icon, about } = OWN_INFO[kind];
                    return (
                      <button
                        key={kind}
                        type="button"
                        title={about}
                        disabled={isFull}
                        onClick={() => add(kind)}
                        {...drag({ kind })}
                        className="flex cursor-grab flex-col items-center gap-1.5 rounded-card border border-line-soft bg-surface shadow-card px-2 py-3 text-[12px] font-medium text-ink hover:border-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Icon className="size-4 text-primary" aria-hidden />
                        {standardName(kind)}
                      </button>
                    );
                  })}
                </div>
              </div>
              {leftOut.length > 0 && (
                <div>
                  <h3 className="text-[13px] font-semibold text-ink">
                    Left out of the report
                  </h3>
                  <p className="mt-0.5 text-[12px] text-muted">
                    Still recorded, but not printed.
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {leftOut.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-2 text-[12px]"
                      >
                        {partName(p)}
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Add back ${partName(p)}`}
                          onClick={() => changePart(p.id, { isOn: true })}
                        >
                          <Plus /> Add back
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {report.parts && (
                <Button
                  variant="link"
                  className="px-0 text-[12px]"
                  onClick={() =>
                    // What the company added is kept, at the end.
                    setParts((all) => [
                      ...standardParts(),
                      ...all.filter(isOwn),
                    ])
                  }
                >
                  Put the standard parts back in order
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="rounded-md bg-surface-2 p-3 sm:p-5">
          <div
            className="mx-auto max-w-[44rem] theme-light border border-hairline bg-white px-4 py-5 text-[12.5px] leading-[1.35] text-ink shadow-sm sm:px-7"
            onDragOver={(e) => {
              if (!dragged) return;
              e.preventDefault();
              // Below the last part, or on a gap: the nearest place above the pointer.
              const rows = [
                ...e.currentTarget.querySelectorAll<HTMLElement>("[data-part]"),
              ];
              const at = rows.findIndex((row) => {
                const box = row.getBoundingClientRect();
                return e.clientY < box.top + box.height / 2;
              });
              setDropAt(at < 0 ? rows.length : at);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                setDropAt(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              drop();
            }}
          >
            <Fixed>
              Answer and Next step, patient details and medical history
            </Fixed>
            <div
              {...pick(HEADING, "name of the test")}
              className={cn(
                "my-3 cursor-pointer rounded border border-transparent px-2 py-1.5 hover:border-primary/50",
                selected === HEADING && "border-primary bg-primary-soft/40",
              )}
            >
              <p className="border-b border-hairline pb-1 text-[13px] font-bold uppercase tracking-wide text-primary">
                {content.name.trim() || "Name of the test"}
              </p>
              {report.heading.trim() !== content.name.trim() && (
                <p className="mt-1 font-semibold">
                  {report.heading.trim() || (
                    <span className="font-normal italic text-subtle">
                      Click to write the name in the report.
                    </span>
                  )}
                </p>
              )}
            </div>
            <ul>
              {shown.map((p, i) => {
                const info = BUILT_IN_INFO[p.kind as BuiltInPartKind];
                const isDragged =
                  !!dragged && "id" in dragged && dragged.id === p.id;
                return (
                  <li key={p.id} data-part className="relative">
                    {dropAt === i && <DropLine />}
                    <div
                      {...pick(p.id, partName(p))}
                      {...drag({ id: p.id })}
                      className={cn(
                        "group relative cursor-pointer rounded border border-transparent py-2 pl-5 pr-2 hover:border-primary/50",
                        selected === p.id &&
                          "border-primary bg-primary-soft/40",
                        isDragged && "opacity-40",
                      )}
                    >
                      <GripVertical
                        aria-hidden
                        className="absolute left-0.5 top-2.5 size-3.5 cursor-grab text-slate-300 group-hover:text-muted"
                      />
                      {info && info.by !== "you" && (
                        <span
                          className={cn(
                            "mb-1 inline-block rounded-full px-2 py-px text-[10.5px] font-medium",
                            BADGE[info.by],
                          )}
                        >
                          {FILLED_BY[info.by]}
                        </span>
                      )}
                      <PartView part={p} content={content} />
                    </div>
                  </li>
                );
              })}
              <li className="relative h-3">
                {dropAt === shown.length && <DropLine />}
              </li>
            </ul>
            <Fixed>Summary and signatures</Fixed>
          </div>
        </div>
      </div>
    </div>
  );
}

const DropLine = () => (
  <div className="pointer-events-none absolute inset-x-0 -top-px z-10 h-0.5 rounded bg-primary" />
);

/** The rest of the report, which no test changes. */
const Fixed = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded border border-dashed border-hairline bg-surface-2 px-3 py-2 text-[12px] text-subtle">
    {children}
    <span className="block text-[11px]">Added to every report for you</span>
  </div>
);
