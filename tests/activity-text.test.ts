import assert from "node:assert/strict";
import { test } from "node:test";
import { activityText } from "@/lib/activity-text";

test("a reused sign-in is explained in plain words and still says whose it was", () => {
  assert.deepEqual(
    activityText({
      action: "Refresh token reuse",
      detail: "Token family revoked for user Jane Merry.",
    }),
    {
      action: "Signed out for safety: an old sign-in was used again",
      detail: "User: Jane Merry",
    },
  );
});

test("the technical words never show, even when the saved detail is different", () => {
  const shown = activityText({
    action: "Refresh token reuse",
    detail: "Token family revoked.",
  });
  assert.equal(shown.detail, "");
  assert.doesNotMatch(shown.action, /token/i);
});

test("the saved entry is not changed", () => {
  const saved = Object.freeze({
    action: "Refresh token reuse",
    detail: "Token family revoked for user Jane Merry.",
  });
  activityText(saved);
  assert.equal(saved.action, "Refresh token reuse");
});

test("every other entry is shown as it was saved", () => {
  for (const action of ["Signed in", "Order submitted", "constructor"]) {
    const entry = { action, detail: "Some detail." };
    assert.deepEqual(activityText(entry), entry);
  }
});
