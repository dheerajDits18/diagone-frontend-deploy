"use client";

import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { limitText } from "@/lib/limits";
import type {
  Question,
  QuestionAnswer,
  RecordedValue,
  ValueField,
} from "@/types/domain";

const recorded = (field: ValueField, values: RecordedValue[]) => {
  const unit = field.unit ? ` ${field.unit}` : "";
  return values
    .filter((v) => v.valueId === field.id)
    .map((v) => ({
      side: v.side === "left" ? "Left" : v.side === "right" ? "Right" : "",
      text: `${v.value}${unit}`,
      limit: v.limit,
    }));
};

/**
 * The measured values beside their normal limits. The app never says how they compare: no colour,
 * mark, warning or sorting (TB6). Only the doctor chooses a result.
 */
export function ValuesTable({
  fields,
  values,
}: {
  fields: ValueField[];
  values: RecordedValue[];
}) {
  return (
    <Table className="text-[12.5px]">
      <THead>
        <TR>
          <TH>Value</TH>
          <TH>Measured</TH>
          <TH>Normal limits</TH>
        </TR>
      </THead>
      <TBody>
        {fields.map((f) => {
          const rows = recorded(f, values);
          const limit = rows[0]?.limit;
          return (
            <TR key={f.id}>
              <TD className="align-top font-medium">{f.label}</TD>
              <TD className="align-top tabular-nums">
                {rows.length
                  ? rows.map((r) => (
                      <p key={r.side}>
                        {r.side && (
                          <span className="inline-block w-11 text-subtle">
                            {r.side}
                          </span>
                        )}{" "}
                        {r.text}
                      </p>
                    ))
                  : "Not recorded"}
              </TD>
              <TD className="align-top">
                {limit ? (
                  <>
                    {limitText(limit, f.unit)}
                    {limit.note && (
                      <p className="text-[11.5px] text-subtle">{limit.note}</p>
                    )}
                  </>
                ) : rows.length ? (
                  "No limits set for this age"
                ) : (
                  "—"
                )}
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}

/** The same values in one line, for what was recorded before a correction. */
export const valuesLine = (fields: ValueField[], values: RecordedValue[]) =>
  fields
    .flatMap((f) =>
      recorded(f, values).map(
        (r) => `${f.label}${r.side && ` ${r.side.toLowerCase()}`}: ${r.text}`,
      ),
    )
    .join("; ");

const answerText = (q: Question, a: QuestionAnswer) => {
  const value =
    q.type === "yes_no"
      ? a.value === "yes"
        ? "Yes"
        : "No"
      : a.value.split("|").join(", ");
  return a.explanation ? `${value}: ${a.explanation}` : value;
};

/** The technician's answers to the test's own questions. */
export function RecordedAnswers({
  questions,
  answers,
}: {
  questions: Question[];
  answers: QuestionAnswer[];
}) {
  return (
    <ul className="space-y-1">
      {answers.map((a) => {
        const q = questions.find((x) => x.id === a.questionId);
        return (
          q && (
            <li key={a.questionId}>
              <span className="text-subtle">{q.prompt}</span> {answerText(q, a)}
            </li>
          )
        );
      })}
    </ul>
  );
}
