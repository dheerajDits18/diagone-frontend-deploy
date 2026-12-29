"use client";

import * as React from "react";
import { RouteLink } from "@/context/Router";
import { CheckRow, Field, FieldError } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DraftProblem, Question, TestContent } from "@/types/domain";

interface SectionProps {
  content: TestContent;
  onChange: (content: TestContent) => void;
  problems: DraftProblem[];
}
const problemAt = (problems: DraftProblem[], field: string) =>
  problems.find((p) => p.field === field)?.message;

export function DetailsSection({ content, onChange, problems }: SectionProps) {
  const set = (change: Partial<TestContent>) =>
    onChange({ ...content, ...change });
  return (
    <div className="max-w-2xl space-y-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <Field
          label="Name"
          htmlFor="test-name"
          error={problemAt(problems, "name")}
        >
          <Input
            id="test-name"
            maxLength={160}
            value={content.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
        <Field
          label="CPT code"
          htmlFor="test-cpt"
          error={problemAt(problems, "cpt")}
        >
          <Input
            id="test-cpt"
            inputMode="numeric"
            maxLength={5}
            value={content.cpt}
            onChange={(e) => set({ cpt: e.target.value.replace(/\D/g, "") })}
          />
        </Field>
      </div>
      <Field label="Description" htmlFor="test-description" optional>
        <Textarea
          id="test-description"
          maxLength={1000}
          value={content.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      <Field
        label="What the technician is asked"
        htmlFor="test-prompt"
        hint="Shown with a yes or no answer when the technician records the test."
        error={problemAt(problems, "testingPrompt")}
      >
        <Input
          id="test-prompt"
          maxLength={300}
          value={content.testingPrompt}
          onChange={(e) => set({ testingPrompt: e.target.value })}
        />
      </Field>
      <div>
        <CheckRow
          label="Needs a hearing test"
          checked={!!content.profile.needsHearingTest}
          onChange={(on) =>
            set({
              // Left out when off, as in a test that never had it, so that ticking it back is no change.
              profile: {
                ...content.profile,
                needsHearingTest: on || undefined,
              },
            })
          }
        />
        <p className="mt-1 text-[12px] text-subtle">
          Clinic staff, the technician and operations see a warning until a
          hearing test is attached to the order. It applies to orders submitted
          after you publish.
        </p>
      </div>
    </div>
  );
}

/** Ticks the medical history questions this test needs, from the company's list. */
export function HistorySection({
  content,
  onChange,
  problems,
  history,
}: SectionProps & { history: Question[] }) {
  const chosen = content.profile.historyQuestionIds;
  const set = (historyQuestionIds: string[]) =>
    onChange({
      ...content,
      profile: { ...content.profile, historyQuestionIds },
    });
  const all = chosen.length === history.length;
  return (
    <div className="space-y-3">
      <p className="max-w-2xl text-[12.5px] text-muted">
        Tick the questions this test needs. An order asks each question once,
        however many of its tests need it. A follow-up question always brings
        the question it follows. To change the wording or add a question, go to{" "}
        <RouteLink
          to="tests-history"
          className="text-primary underline underline-offset-2"
        >
          Medical history questions
        </RouteLink>
        .
      </p>
      <FieldError>{problemAt(problems, "historyQuestionIds")}</FieldError>
      <div className="flex items-center gap-3 text-[12.5px]">
        <span className="text-muted">
          {chosen.length} of {history.length} chosen
        </span>
        <Button
          variant="link"
          onClick={() => set(all ? [] : history.map((q) => q.id))}
        >
          {all ? "Clear all" : "Choose all"}
        </Button>
      </div>
      <ul className="divide-y divide-hairline rounded-md border border-hairline">
        {history.map((q) => (
          <li
            key={q.id}
            className={q.showIf ? "py-2.5 pl-9 pr-3" : "px-3 py-2.5"}
          >
            <CheckRow
              label={q.prompt}
              checked={chosen.includes(q.id)}
              onChange={(on) =>
                set(on ? [...chosen, q.id] : chosen.filter((id) => id !== q.id))
              }
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PreparationSection({ content, onChange }: SectionProps) {
  return (
    <Field
      label="Instructions for the patient"
      htmlFor="test-preparation"
      optional
      hint="What to do before the test, such as medicines to stop or food to avoid."
      className="max-w-2xl"
    >
      <Textarea
        id="test-preparation"
        rows={12}
        maxLength={8000}
        value={content.profile.preparation}
        onChange={(e) =>
          onChange({
            ...content,
            profile: { ...content.profile, preparation: e.target.value },
          })
        }
      />
    </Field>
  );
}
