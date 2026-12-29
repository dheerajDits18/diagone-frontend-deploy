import assert from "node:assert/strict";
import { test } from "node:test";
import { noFreeTimeMessage } from "@/lib/no-free-time";
import type { DiagoneLocation, NoFreeTime } from "@/types/domain";

const south = { id: "s", name: "Austin South" } as DiagoneLocation;
const say = (why: Partial<NoFreeTime>) =>
  noFreeTimeMessage(
    { reason: null, tests: [], suggestion: null, ...why },
    "Austin North",
  );

test("names the test and the location to try", () => {
  assert.equal(
    say({
      reason: "no_trained_technician",
      tests: ["Auditory Brain Response"],
      suggestion: south,
    }),
    "Auditory Brain Response has no trained technician at Austin North. Try Austin South.",
  );
});

test("names every test, and says when nowhere else can do them", () => {
  assert.equal(
    say({ reason: "no_trained_technician", tests: ["A", "B", "C"] }),
    "A, B and C have no trained technician at Austin North. No other location has a free time for all of these tests.",
  );
});

test("gives the other reasons their own message", () => {
  assert.match(
    say({ reason: "no_technician_for_all", suggestion: south })!,
    /^No single technician at Austin North .* Try Austin South, or split/,
  );
  assert.equal(
    say({ reason: "fully_booked", suggestion: south }),
    "Every trained technician at Austin North is booked or away for the next 12 weeks. Try Austin South.",
  );
});

test("has nothing to explain when a time is free", () => {
  assert.equal(say({}), null);
});
