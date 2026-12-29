import assert from "node:assert/strict";
import test from "node:test";
import type { NextStep, OrderWarning } from "@/types/domain";
import { needsYou, requestAction, takeRequestedAction } from "@/lib/next-step";

const step = (isYours: boolean) => ({ isYours }) as NextStep;

test("an order needs you when it is your turn or has a warning", () => {
  assert.equal(needsYou({ nextStep: step(true), warnings: [] }), true);
  assert.equal(needsYou({ nextStep: step(false), warnings: [] }), false);
  const warnings = [{ code: "report_late" }] as OrderWarning[];
  assert.equal(needsYou({ nextStep: step(false), warnings }), true);
});

test("a button in a list opens its dialog once, on its own order", () => {
  assert.equal(requestAction("move_visit", "a"), "order-a");
  assert.equal(takeRequestedAction("b"), null);
  assert.equal(takeRequestedAction("a"), null);
  requestAction("move_to_today", "a");
  assert.equal(takeRequestedAction("a"), "move_to_today");
  assert.equal(takeRequestedAction("a"), null);
});

test("a button with its own screen goes there, and one that saves at once is not run", () => {
  assert.equal(requestAction("write_report", "a"), "diagnosis-a");
  assert.equal(requestAction("record_call", "a"), "order-a");
  assert.equal(takeRequestedAction("a"), null);
});
