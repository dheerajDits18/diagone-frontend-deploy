import assert from "node:assert/strict";
import { test } from "node:test";
import { copyAction, draftText, isOutOfDate } from "@/lib/summary-draft";
import type { TestFinding } from "@/types/domain";

const f = (
  orderTestId: string,
  result: TestFinding["result"],
  impression = "",
): TestFinding => ({ orderTestId, result, impression });

test("a draft is out of date once a result or an impression changes", () => {
  const from = [f("a", "normal", "Fine"), f("b", "abnormal")];
  assert.equal(isOutOfDate(from, from), false);
  assert.equal(isOutOfDate(from, [from[1], f("a", "normal", "Fine ")]), false);
  assert.equal(isOutOfDate(from, [f("a", "abnormal", "Fine"), from[1]]), true);
  assert.equal(isOutOfDate(from, [f("a", null, "Fine"), from[1]]), true);
  assert.equal(isOutOfDate(from, [f("a", "normal", "Weak"), from[1]]), true);
  assert.equal(isOutOfDate(from, [from[0]]), true);
});

test("text that is already there is replaced only after asking", () => {
  assert.equal(copyAction("  ", "Draft."), "copy");
  assert.equal(copyAction("My own words", "Draft."), "ask");
  assert.equal(copyAction("Draft. ", "Draft."), "done");
});

test("the sentences are copied together", () => {
  const s = (text: string) => ({ text, orderTestIds: [] });
  assert.equal(draftText([s("One. "), s("Two.")]), "One. Two.");
  assert.equal(draftText([]), "");
});
