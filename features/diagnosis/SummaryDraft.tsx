"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { ApiOrder } from "@/lib/api-types";
import type {
  DraftSentence,
  OrderTest,
  SummaryDraft,
  TestFinding,
} from "@/types/domain";
import { Banner } from "@/components/shared/Section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";
import { missingFindingsMessage } from "@/lib/findings";
import { orderApi } from "@/lib/orders-api";
import {
  copyAction,
  DRAFT_FIELDS,
  draftText,
  isOutOfDate,
  NO_DRAFT,
  testSectionId,
  type DraftField,
} from "@/lib/summary-draft";

/**
 * Asks for an AI draft and keeps it while the page is open (AI1). It is never written to the browser's
 * storage, and nothing reaches the report until the signer copies it.
 */
export function useSummaryDraft({
  order,
  findings,
  missing,
  save,
}: {
  order: ApiOrder;
  findings: TestFinding[];
  /** Performed tests without a finding. */
  missing: OrderTest[];
  /** Saves the report. False when it did not work. */
  save: () => Promise<boolean>;
}) {
  const [made, setMade] = React.useState<{
    draft: SummaryDraft;
    from: TestFinding[];
  } | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [isWriting, setIsWriting] = React.useState(false);
  /** From the last reply. The order still has the count from before it. */
  const [counted, setCounted] = React.useState(Infinity);
  const isOn = !!order.summaryDraft;
  const left = Math.min(order.summaryDraft?.left ?? 0, counted);

  const ask = async () => {
    if (isWriting || left < 1) return;
    if (missing.length) {
      toast.error(missingFindingsMessage(missing, "asking for a draft"));
      return;
    }
    setProblem(null);
    setIsWriting(true);
    try {
      if (!(await save())) return;
      const draft = await orderApi.draftSummary(order.id);
      setMade({ draft, from: findings });
      setCounted(draft.left);
    } catch (e) {
      const isRefusal =
        e instanceof ApiError && e.status >= 400 && e.status < 500;
      setProblem(isRefusal ? e.message : NO_DRAFT);
      if (e instanceof ApiError && typeof e.details?.left === "number")
        setCounted(e.details.left);
    } finally {
      setIsWriting(false);
    }
  };
  const recordUse = () => {
    // A failure is shown by the API client. The copied text stays.
    void orderApi.markDraftUsed(order.id).catch(() => undefined);
  };
  return {
    isOn,
    left,
    isWriting,
    problem,
    draft: made?.draft ?? null,
    isOutOfDate: !!made && isOutOfDate(made.from, findings),
    ask,
    recordUse,
  };
}
type DraftState = ReturnType<typeof useSummaryDraft>;

/** Shown only when the API says this person may ask for a draft. */
export function DraftButton({ draft }: { draft: DraftState }) {
  if (!draft.isOn) return null;
  const left =
    draft.left < 1
      ? "No drafts are left for this order."
      : `Saves the report, then sends your findings to an AI. Names found on the order are taken out first. ${draft.left} left for this order.`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button
        size="sm"
        variant="outline"
        disabled={draft.isWriting || draft.left < 1}
        onClick={() => void draft.ask()}
      >
        <Sparkles className="!size-3" />
        {draft.isWriting ? "Drafting…" : "Draft summary"}
      </Button>
      <p className="text-[11px] text-subtle" role="status">
        {draft.isWriting
          ? "This can take up to 30 seconds. You can keep working."
          : left}
      </p>
    </div>
  );
}

/** The draft, beside the fields it can be copied into. Each sentence leads to the tests it came from. */
export function DraftPanel({
  draft: { draft, problem, isOutOfDate: isOld },
  tests,
  value,
  disabled,
  onUse,
}: {
  draft: DraftState;
  tests: OrderTest[];
  value: Record<DraftField, string>;
  disabled: boolean;
  onUse: (change: Partial<Record<DraftField, string>>) => void;
}) {
  const [asking, setAsking] = React.useState<DraftField | null>(null);
  if (!draft && !problem) return null;
  const sentencesOf: Record<DraftField, DraftSentence[]> = {
    findingsSummary: draft?.summary ?? [],
    recommendation: draft?.recommendation ? [draft.recommendation] : [],
  };
  const copy = (field: DraftField) => {
    const label = DRAFT_FIELDS.find((f) => f.field === field)?.label;
    onUse({ [field]: draftText(sentencesOf[field]) });
    setAsking(null);
    toast.success(`Copied to ${label}`, {
      description: "Check it and edit it before you sign.",
    });
  };
  const asked = DRAFT_FIELDS.find((f) => f.field === asking);
  return (
    <>
      {problem && <Banner tone="warning" title={problem} />}
      {draft && (
        <section
          aria-label="AI draft, check before use"
          className="space-y-3 rounded-ctl border border-primary/20 bg-primary-soft px-4 py-3 text-[12.5px]"
        >
          <p className="font-semibold">AI draft, check before use</p>
          {isOld && (
            <Banner tone="warning" title="This draft is out of date">
              A finding changed after it was made. Text you already copied may
              need changing too.
            </Banner>
          )}
          {DRAFT_FIELDS.map(({ field, label }) => {
            const sentences = sentencesOf[field];
            if (!sentences.length) return null;
            const action = copyAction(value[field], draftText(sentences));
            return (
              <div key={field} className="space-y-2">
                <p className="text-subtle">{label}</p>
                <ul className="space-y-2">
                  {sentences.map((s, i) => (
                    <li key={i}>
                      <p className="break-words">{s.text}</p>
                      <TestLinks
                        label="From"
                        ids={s.orderTestIds}
                        tests={tests}
                      />
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={
                    action === "done"
                      ? `Copied to ${label}`
                      : `Use this text for ${label}`
                  }
                  disabled={disabled || action === "done"}
                  onClick={() =>
                    action === "ask" ? setAsking(field) : copy(field)
                  }
                >
                  {action === "done" ? "Copied" : "Use this text"}
                </Button>
              </div>
            );
          })}
          <TestLinks
            label="Not mentioned in this draft"
            ids={draft.notMentioned}
            tests={tests}
          />
        </section>
      )}
      {asked && (
        <Dialog open onOpenChange={(open) => !open && setAsking(null)}>
          <DialogContent
            title={`Replace the text in ${asked.label}?`}
            description="The text that is there now will be lost."
            footer={
              <>
                <Button variant="outline" onClick={() => setAsking(null)}>
                  Keep my text
                </Button>
                <Button disabled={disabled} onClick={() => copy(asked.field)}>
                  Replace
                </Button>
              </>
            }
          >
            <dl className="space-y-3 text-[12.5px]">
              <div>
                <dt className="text-subtle">Now</dt>
                <dd className="whitespace-pre-line break-words">
                  {value[asked.field]}
                </dd>
              </div>
              <div>
                <dt className="text-subtle">AI draft</dt>
                <dd className="break-words">
                  {draftText(sentencesOf[asked.field])}
                </dd>
              </div>
            </dl>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function TestLinks({
  label,
  ids,
  tests,
}: {
  label: string;
  ids: string[];
  tests: OrderTest[];
}) {
  const linked = tests.filter((t) => ids.includes(t.id));
  if (!linked.length) return null;
  const goTo = (id: string) => {
    const section = document.getElementById(testSectionId(id));
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
    section?.focus({ preventScroll: true });
  };
  return (
    <p className="flex flex-wrap gap-x-2 text-[12px] text-subtle">
      {label}:
      {linked.map((t) => (
        <button
          key={t.id}
          type="button"
          className="text-primary-text underline-offset-4 hover:underline"
          onClick={() => goTo(t.id)}
        >
          {t.test.name}
        </button>
      ))}
    </p>
  );
}
