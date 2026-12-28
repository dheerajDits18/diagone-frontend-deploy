"use client";

import * as React from "react";
import { RadioGroup, YesNo } from "@/components/shared/Form";
import { Textarea } from "@/components/ui/textarea";
import type { Question, QuestionAnswer } from "@/types/domain";
import { cn } from "@/lib/utils";

/** Answers being filled in, by question id. */
export type Answers = Record<string, { value: string; explanation?: string }>;

/** Choices that rule out the others in their list. */
const EXCLUSIVE = [
  "Does not apply",
  "None of the above",
  "I do not have imbalance",
];

export const answersFrom = (saved: QuestionAnswer[] = []): Answers =>
  Object.fromEntries(
    saved.map((a) => [
      a.questionId,
      { value: a.value, explanation: a.explanation },
    ]),
  );

/** The questions these answers lead to, as the API works it out: a follow-up needs its parent asked too. */
function askedQuestions(questions: Question[], answers: Answers): Question[] {
  const open = new Set<string>();
  return questions.filter((q) => {
    const parent = q.showIf?.questionId;
    const isAsked =
      !parent ||
      (open.has(parent) &&
        (answers[parent]?.value ?? "").split("|").includes(q.showIf!.value));
    if (isAsked) open.add(q.id);
    return isAsked;
  });
}

/** Required questions still open, a missing explanation included. */
export const missingQuestions = (questions: Question[], answers: Answers) =>
  askedQuestions(questions, answers).filter((q) => {
    const a = answers[q.id];
    return (
      q.required &&
      (!a?.value.trim() ||
        (q.explainWhenYes && a.value === "yes" && !a.explanation?.trim()))
    );
  });

/** What to send: answers to the questions that were asked. */
export const answersToSend = (
  questions: Question[],
  answers: Answers,
): QuestionAnswer[] =>
  askedQuestions(questions, answers)
    .filter((q) => answers[q.id]?.value)
    .map((q) => ({
      questionId: q.id,
      value: answers[q.id].value,
      ...(answers[q.id].explanation
        ? { explanation: answers[q.id].explanation }
        : {}),
    }));

/** A list of questions to answer: the medical history, or a test's own. */
export function QuestionFields({
  name,
  questions,
  answers,
  onChange,
  readOnly,
  showMissing,
}: {
  /** Sets this form's radio buttons apart from another's on the same page. */
  name: string;
  questions: Question[];
  answers: Answers;
  onChange: (answers: Answers) => void;
  readOnly: boolean;
  showMissing: boolean;
}) {
  const missing = missingQuestions(questions, answers);
  const set = (id: string, change: Partial<Answers[string]>) => {
    const current = answers[id] ?? { value: "" };
    onChange({ ...answers, [id]: { ...current, ...change } });
  };
  const toggle = (id: string, option: string, on: boolean) => {
    const chosen = (answers[id]?.value ?? "").split("|").filter(Boolean);
    let next = on
      ? [...chosen, option]
      : chosen.filter((other) => other !== option);
    if (on && EXCLUSIVE.includes(option)) next = [option];
    else if (on) next = next.filter((other) => !EXCLUSIVE.includes(other));
    set(id, { value: next.join("|") });
  };

  return (
    <ol className="space-y-5">
      {askedQuestions(questions, answers).map((q, i) => {
        const a = answers[q.id];
        const isMissing = showMissing && missing.includes(q);
        return (
          <li
            key={q.id}
            className={cn(
              "rounded-md",
              isMissing && "bg-rose-50/60 p-2 ring-1 ring-rose-200",
            )}
          >
            <p className="mb-2 text-[13px] font-medium">
              {i + 1}. {q.prompt}
              {!q.required && (
                <span className="font-normal text-subtle"> (optional)</span>
              )}
            </p>
            {q.type === "yes_no" && (
              <YesNo
                name={`${name}-${q.id}`}
                value={a?.value ?? ""}
                onChange={(value) => set(q.id, { value })}
                disabled={readOnly}
              />
            )}
            {q.type === "single_choice" && (
              <RadioGroup
                name={`${name}-${q.id}`}
                value={a?.value ?? ""}
                onChange={(value) => set(q.id, { value })}
                options={(q.options ?? []).map((o) => ({ value: o, label: o }))}
                disabled={readOnly}
              />
            )}
            {q.type === "multi_choice" && (
              <div className="grid gap-x-5 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {q.options?.map((o) => (
                  <label
                    key={o}
                    className="flex items-center gap-2 text-[12.5px]"
                  >
                    <input
                      type="checkbox"
                      disabled={readOnly}
                      checked={(a?.value ?? "").split("|").includes(o)}
                      onChange={(e) => toggle(q.id, o, e.target.checked)}
                      className="size-3.5 accent-[#0b6a9a]"
                    />
                    {o}
                  </label>
                ))}
              </div>
            )}
            {q.type === "text" && (
              <Textarea
                aria-label={q.prompt}
                rows={2}
                maxLength={4000}
                disabled={readOnly}
                value={a?.value ?? ""}
                onChange={(e) => set(q.id, { value: e.target.value })}
              />
            )}
            {q.explainWhenYes && a?.value === "yes" && (
              <Textarea
                aria-label={`Explanation: ${q.prompt}`}
                className="mt-2"
                rows={2}
                maxLength={4000}
                disabled={readOnly}
                placeholder={q.explainPrompt ?? "Please describe"}
                value={a.explanation ?? ""}
                onChange={(e) => set(q.id, { explanation: e.target.value })}
              />
            )}
            {isMissing && (
              <p className="mt-1 text-[11.5px] text-rose-700">
                This question needs an answer.
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
