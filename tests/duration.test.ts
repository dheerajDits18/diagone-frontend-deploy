import assert from "node:assert/strict";
import { test } from "node:test";
import { fmtElapsed } from "@/lib/duration";

test("times under an hour are in minutes", () => {
  assert.equal(fmtElapsed(0), "0 min");
  assert.equal(fmtElapsed(59), "59 min");
  assert.equal(fmtElapsed(60), "1 h");
  assert.equal(fmtElapsed(80), "1 h 20 min");
  assert.equal(fmtElapsed(24 * 60), "1 day");
  assert.equal(fmtElapsed(76 * 60 + 5), "3 days 4 h");
});
