"use client";

import * as React from "react";
import { ErrorState, LoadingState } from "@/components/shared/LoadState";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Pill } from "@/components/shared/StatusPill";
import { describeApiError } from "@/lib/api";
import { testBuilderApi } from "@/lib/test-builder-api";
import { useLoad } from "@/lib/use-load";
import type { HistoryQuestions, Question } from "@/types/domain";
import { DraftActions } from "./DraftActions";
import { Problems } from "./Problems";
import { QuestionListEditor } from "./QuestionListEditor";
import { TestsNav } from "./TestsNav";
import { UnsavedGuard } from "./UnsavedGuard";
import { useDraftEditor } from "./useDraftEditor";

const MAX_QUESTIONS = 200;

/** One list of medical history questions for the whole company. Each test ticks the ones it needs (TB4). */
export function HistoryQuestionsPage() {
  const page = useLoad("history-questions", testBuilderApi.history);
  if (page.data)
    return (
      <HistoryEditor
        item={page.data}
        onSaved={page.mutate}
        onReload={page.reload}
      />
    );
  return (
    <div>
      <PageHeader title="Tests" tabs={<TestsNav current="tests-history" />} />
      <PageBody>
        {page.status === "error" ? (
          <ErrorState
            message={describeApiError(page.error)}
            onRetry={page.reload}
          />
        ) : (
          <LoadingState />
        )}
      </PageBody>
    </div>
  );
}

function HistoryEditor({
  item,
  onSaved,
  onReload,
}: {
  item: HistoryQuestions;
  onSaved: (item: HistoryQuestions) => void;
  onReload: () => void;
}) {
  const stored = item.draft?.questions ?? item.questions;
  const editor = useDraftEditor<HistoryQuestions, Question[]>({
    item,
    stored,
    start: stored,
    save: testBuilderApi.saveHistoryDraft,
    publish: testBuilderApi.publishHistory,
    onSaved,
  });
  const problems = item.draft?.problems ?? [];
  return (
    <div>
      <UnsavedGuard when={editor.isDirty} />
      <PageHeader
        title="Tests"
        meta={
          <>
            <Pill tone="neutral">
              {item.isStandard ? "Standard list" : `Version ${item.versionNo}`}
            </Pill>
            {item.draft && <Pill tone="blue">Draft changes</Pill>}
          </>
        }
        actions={
          <DraftActions
            editor={editor}
            hasDraft={!!item.draft}
            what="Medical history questions"
            onProblems={() => window.scrollTo({ top: 0 })}
            onPublished={() => {}}
            onReload={onReload}
          />
        }
        tabs={<TestsNav current="tests-history" />}
      />
      <PageBody className="max-w-4xl">
        <Problems problems={problems} />
        <p className="max-w-2xl text-[12.5px] text-muted">
          One list for all your tests. Each test ticks the questions it needs,
          and an order asks each of them once, however many tests need it.
        </p>
        <QuestionListEditor
          questions={editor.content}
          onChange={editor.setContent}
          saved={stored}
          problems={problems}
          max={MAX_QUESTIONS}
          usedBy={item.usedBy}
          empty="Add the questions the technician asks the patient before testing."
        />
      </PageBody>
    </div>
  );
}
