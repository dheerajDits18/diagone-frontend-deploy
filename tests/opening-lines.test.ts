import assert from "node:assert/strict";
import { test } from "node:test";
import { isSignedWithoutLines, openingLineErrors } from "@/lib/opening-lines";

test("each empty line is named, and spaces are not an answer", () => {
  assert.deepEqual(openingLineErrors({ answer: " \n", recommendation: "" }), {
    answer: "Write the Answer before signing.",
    recommendation: "Write the Next step before signing.",
  });
  assert.deepEqual(
    openingLineErrors({ answer: "No loss.", recommendation: "Rest" }),
    {},
  );
});

test("300 characters are fine and 301 are not", () => {
  const of = (n: number) =>
    openingLineErrors({ answer: "x".repeat(n), recommendation: "Rest" });
  assert.deepEqual(of(300), {});
  assert.deepEqual(of(301), {
    answer: "Shorten the Answer to 300 characters before signing. It has 301.",
  });
});

test("only a signed report without an Answer keeps its old layout", () => {
  const finalizedAt = "2026-12-11T16:00:00.000Z";
  assert.equal(isSignedWithoutLines({ finalizedAt }), true);
  assert.equal(isSignedWithoutLines({ finalizedAt, answer: "Yes" }), false);
  assert.equal(isSignedWithoutLines({}), false);
  assert.equal(isSignedWithoutLines(undefined), false);
});
