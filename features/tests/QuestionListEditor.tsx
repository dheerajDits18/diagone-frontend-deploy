"use client";

import * as React from "react";
import { ChevronDown, ListChecks, Plus, X } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { CheckRow, Field, FieldError } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { DraftProblem, Question, QuestionType } from "@/types/domain";
import { cn, uid } from "@/lib/utils";
import { RowActions, moved } from "./RowActions";

export const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: "yes_no", label: "Yes or no" },
  { value: "single_choice", label: "Choose one" },
  { value: "multi_choice", label: "Choose any" },
  { value: "text", label: "Free text" },
];
const typeLabel = (type: QuestionType) =>
  QUESTION_TYPES.find((t) => t.value === type)!.label;
const ALWAYS = "always";

/** The answers another question can follow. Free text has none. */
function answersOf(q: Question): { value: string; label: string }[] {
  if (q.type === "yes_no")
    return [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ];
  if (q.type === "text") return [];
  return (q.options ?? [])
    .filter((o) => o.trim())
    .map((o) => ({ value: o, label: o }));
}

/** Keeps only the settings the new type uses. */
function withType(q: Question, type: QuestionType): Question {
  const { id, prompt, required, showIf } = q;
  const kept = { id, prompt, required, type, ...(showIf ? { showIf } : {}) };
  return type === "single_choice" || type === "multi_choice"
    ? { ...kept, options: q.options ?? ["", ""] }
    : kept;
}

/** Adds, changes, orders and removes questions. Used for a test's own questions and for medical history. */
export function QuestionListEditor({
  questions,
  onChange,
  saved,
  problems,
  max,
  usedBy = {},
  empty,
}: {
  questions: Question[];
  onChange: (questions: Question[]) => void;
  /** The list as last saved. A problem such as `questions.3` is about the fourth question in it. */
  saved: Question[];
  problems: DraftProblem[];
  max: number;
  /** Question id to the tests that need it. Those can't be removed. */
  usedBy?: Record<string, string[]>;
  empty: string;
}) {
  const [openId, setOpenId] = React.useState<string | null>(null);

  const add = () => {
    const id = uid("q");
    onChange([
      ...questions,
      { id, prompt: "", type: "yes_no", required: true },
    ]);
    setOpenId(id);
  };

  return (
    <div className="space-y-3">
      {questions.length === 0 ? (
        <EmptyState
          compact
          icon={ListChecks}
          title="No questions yet"
          body={empty}
        />
      ) : (
        <ol className="space-y-2">
          {questions.map((q, i) => (
            <QuestionRow
              key={q.id}
              question={q}
              index={i}
              all={questions}
              isOpen={openId === q.id}
              onToggle={() => setOpenId(openId === q.id ? null : q.id)}
              problems={problems.filter(
                (p) =>
                  p.field ===
                  `questions.${saved.findIndex((x) => x.id === q.id)}`,
              )}
              usedBy={usedBy[q.id]}
              onChangeAll={onChange}
            />
          ))}
        </ol>
      )}
      <Button
        variant="outline-primary"
        onClick={add}
        disabled={questions.length >= max}
      >
        <Plus /> Add question
      </Button>
      {questions.length >= max && (
        <p className="text-[12px] text-subtle">
          A list can have up to {max} questions.
        </p>
      )}
    </div>
  );
}

function QuestionRow({
  question: q,
  index,
  all,
  isOpen,
  onToggle,
  problems,
  usedBy,
  onChangeAll,
}: {
  question: Question;
  index: number;
  all: Question[];
  isOpen: boolean;
  onToggle: () => void;
  problems: DraftProblem[];
  usedBy?: string[];
  onChangeAll: (questions: Question[]) => void;
}) {
  const name = `question ${index + 1}`;
  const set = (next: Question) =>
    onChangeAll(all.map((x) => (x.id === q.id ? next : x)));
  const parent = q.showIf && all.find((x) => x.id === q.showIf!.questionId);

  return (
    <li
      className={cn(
        "rounded-md border bg-surface",
        problems.length ? "border-rose-300" : "border-hairline",
      )}
    >
      <div className="flex items-start gap-2 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 rounded py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary-ring"
        >
          <ChevronDown
            className={cn(
              "mt-0.5 size-4 shrink-0 text-subtle transition-transform",
              !isOpen && "-rotate-90",
            )}
            aria-hidden
          />
          <span className="min-w-0">
            <span className="block break-words text-[13px] font-medium text-ink">
              {index + 1}. {q.prompt.trim() || "New question"}
            </span>
            <span className="block text-[12px] text-subtle">
              {typeLabel(q.type)} · {q.required ? "Required" : "Optional"}
              {q.showIf &&
                ` · Only asked after "${parent?.prompt.trim() || "a missing question"}"`}
            </span>
          </span>
        </button>
        <RowActions
          name={name}
          index={index}
          count={all.length}
          onMove={(by) => onChangeAll(moved(all, index, by))}
          onRemove={() => onChangeAll(all.filter((x) => x.id !== q.id))}
          cannotRemove={usedBy && `Used by ${usedBy.join(", ")}`}
        />
      </div>

      {problems.length > 0 && (
        <div className="space-y-0.5 px-3 pb-2 pl-9">
          {problems.map((p) => (
            <FieldError key={p.message}>{p.message}</FieldError>
          ))}
        </div>
      )}

      {isOpen && (
        <div className="space-y-3 border-t border-hairline bg-slate-50/60 p-3">
          <Field label="Question" htmlFor={`${q.id}-prompt`}>
            <Textarea
              id={`${q.id}-prompt`}
              className="min-h-14"
              rows={2}
              maxLength={500}
              value={q.prompt}
              autoFocus={!q.prompt}
              onChange={(e) => set({ ...q, prompt: e.target.value })}
            />
          </Field>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <Field label="Answer" htmlFor={`${q.id}-type`} className="w-48">
              <Select
                value={q.type}
                onValueChange={(v) => set(withType(q, v as QuestionType))}
              >
                <SelectTrigger id={`${q.id}-type`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {QUESTION_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="pb-1.5">
              <CheckRow
                label="Must be answered"
                checked={q.required}
                onChange={(required) => set({ ...q, required })}
              />
            </div>
          </div>

          {(q.type === "single_choice" || q.type === "multi_choice") && (
            <Choices question={q} all={all} onChangeAll={onChangeAll} />
          )}

          {q.type === "yes_no" && (
            <div className="space-y-2">
              <CheckRow
                label="Ask for an explanation when the answer is yes"
                checked={!!q.explainWhenYes}
                onChange={(on) =>
                  set({ ...q, explainWhenYes: on || undefined })
                }
              />
              {q.explainWhenYes && (
                <Field
                  label="Hint in the explanation box"
                  htmlFor={`${q.id}-explain`}
                  optional
                >
                  <Input
                    id={`${q.id}-explain`}
                    maxLength={500}
                    value={q.explainPrompt ?? ""}
                    placeholder="Please describe"
                    onChange={(e) =>
                      set({ ...q, explainPrompt: e.target.value || undefined })
                    }
                  />
                </Field>
              )}
            </div>
          )}

          <FollowUp
            question={q}
            parent={parent}
            earlier={all.slice(0, index).filter((x) => x.type !== "text")}
            onChange={set}
          />
          {usedBy && (
            <p className="text-[12px] text-subtle">
              Used by {usedBy.join(", ")}. To remove it, untick it in those
              tests and publish them first.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

function Choices({
  question: q,
  all,
  onChangeAll,
}: {
  question: Question;
  all: Question[];
  onChangeAll: (questions: Question[]) => void;
}) {
  const options = q.options ?? [];
  // Follow-ups of the choice being edited. They are noted on focus, because half-typed text can match
  // another choice for a moment.
  const followers = React.useRef<string[]>([]);
  const setOptions = (next: string[]) =>
    onChangeAll(all.map((x) => (x.id === q.id ? { ...q, options: next } : x)));

  const rename = (i: number, text: string) =>
    onChangeAll(
      all.map((x) =>
        x.id === q.id
          ? { ...q, options: options.map((o, j) => (j === i ? text : o)) }
          : followers.current.includes(x.id)
            ? { ...x, showIf: { questionId: q.id, value: text } }
            : x,
      ),
    );

  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-[13px] font-medium text-ink">
        Choices
      </legend>
      {options.map((o, i) => (
        <div key={i} className="flex max-w-md items-center gap-1">
          <Input
            aria-label={`Choice ${i + 1}`}
            maxLength={200}
            value={o}
            onFocus={() => {
              followers.current = all
                .filter(
                  (x) => x.showIf?.questionId === q.id && x.showIf.value === o,
                )
                .map((x) => x.id);
            }}
            onChange={(e) => rename(i, e.target.value)}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove choice ${i + 1}`}
            onClick={() => setOptions(options.filter((_, j) => j !== i))}
          >
            <X />
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        disabled={options.length >= 50}
        onClick={() => setOptions([...options, ""])}
      >
        <Plus /> Add choice
      </Button>
    </fieldset>
  );
}

/** "Only ask this after ..." An earlier question with set answers, and the answer that opens this one. */
function FollowUp({
  question: q,
  parent,
  earlier,
  onChange,
}: {
  question: Question;
  parent?: Question;
  earlier: Question[];
  onChange: (q: Question) => void;
}) {
  if (!earlier.length && !q.showIf) return null;
  const answers = parent ? answersOf(parent) : [];
  const pick = (id: string) => {
    if (id === ALWAYS) return onChange({ ...q, showIf: undefined });
    const next = earlier.find((x) => x.id === id);
    if (next)
      onChange({
        ...q,
        showIf: { questionId: id, value: answersOf(next)[0]?.value ?? "" },
      });
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="When to ask it" htmlFor={`${q.id}-after`}>
        <Select value={q.showIf?.questionId ?? ALWAYS} onValueChange={pick}>
          <SelectTrigger id={`${q.id}-after`}>
            <SelectValue placeholder="Choose a question above this one" />
          </SelectTrigger>
          <SelectContent className="max-w-[min(32rem,90vw)] overflow-y-auto">
            <SelectItem value={ALWAYS}>Always</SelectItem>
            {earlier.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                After &quot;{x.prompt.trim() || "New question"}&quot;
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {q.showIf && (
        <Field label="If the answer is" htmlFor={`${q.id}-answer`}>
          <Select
            value={q.showIf.value}
            onValueChange={(value) =>
              onChange({ ...q, showIf: { ...q.showIf!, value } })
            }
          >
            <SelectTrigger id={`${q.id}-answer`}>
              <SelectValue placeholder="Choose an answer" />
            </SelectTrigger>
            <SelectContent className="overflow-y-auto">
              {[...new Map(answers.map((a) => [a.value, a])).values()].map(
                (a) => (
                  <SelectItem key={a.value} value={a.value}>
                    {a.label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </Field>
      )}
    </div>
  );
}
