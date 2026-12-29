"use client";

import * as React from "react";
import type { NormalAbnormal, OrderTest, TestFinding } from "@/types/domain";
import { Field, RadioGroup } from "@/components/shared/Form";
import { Banner } from "@/components/shared/Section";
import { Textarea } from "@/components/ui/textarea";
import {
  hasImpression,
  missingFindingsMessage,
  needsResult,
} from "@/lib/findings";

export const NA_OPTIONS: {
  value: Exclude<NormalAbnormal, "">;
  label: string;
}[] = [
  { value: "normal", label: "Normal" },
  { value: "abnormal", label: "Abnormal" },
];

/** The signer's result and impression for one performed test. */
export function FindingFields({
  test: t,
  finding,
  onChange,
  disabled,
  missing,
  isFixedForm = false,
  label = "",
}: {
  test: OrderTest;
  finding: TestFinding;
  onChange: (finding: TestFinding) => void;
  disabled: boolean;
  /** Marks the test: the signer tried to sign without a finding for it. */
  missing: boolean;
  isFixedForm?: boolean;
  /** The test's name, where the fields do not already stand under it. */
  label?: string;
}) {
  const isChoiceNeeded = needsResult(t, isFixedForm);
  const set = (change: Partial<TestFinding>) =>
    onChange({ ...finding, ...change });
  return (
    <>
      <Field
        label={label ? `${label}: result` : "Result"}
        optional={!isChoiceNeeded}
        error={missing && isChoiceNeeded ? "Select Normal or Abnormal" : null}
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <RadioGroup
            name={`result-${t.id}`}
            value={finding.result ?? ""}
            onChange={(result) => set({ result })}
            options={NA_OPTIONS}
            disabled={disabled}
          />
          {finding.result && !disabled && (
            <button
              type="button"
              className="text-primary hover:underline"
              onClick={() => set({ result: null })}
            >
              Clear
            </button>
          )}
        </div>
      </Field>
      {hasImpression(t, isFixedForm) && (
        <Field
          label={label ? `${label}: impression` : "Impression"}
          htmlFor={`impression-${t.id}`}
          optional={isChoiceNeeded || !!finding.result}
          error={
            missing && !isChoiceNeeded
              ? "Write an impression, or select Normal or Abnormal"
              : null
          }
        >
          <Textarea
            id={`impression-${t.id}`}
            rows={3}
            maxLength={4000}
            disabled={disabled}
            invalid={missing && !isChoiceNeeded}
            value={finding.impression}
            onChange={(e) => set({ impression: e.target.value })}
          />
        </Field>
      )}
    </>
  );
}

/** Stays on screen after a refused submit, until every named test has a finding. */
export function MissingFindings({ tests }: { tests: OrderTest[] }) {
  if (!tests.length) return null;
  return (
    <Banner tone="danger" title={missingFindingsMessage(tests)}>
      Each performed test needs one. The tests are marked below.
    </Banner>
  );
}
