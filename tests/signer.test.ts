import assert from "node:assert/strict";
import { test } from "node:test";
import { currentCheck, licenceStopsSubmit } from "@/lib/signer";
import type { SignerCheck } from "@/types/domain";

const expired: SignerCheck = {
  code: "LICENCE_INVALID",
  message: "Your licence expired on 01/31/2020.",
};
const ranTest: SignerCheck = {
  code: "SIGNER_NOT_ALLOWED",
  message: "You ran this test.",
};

test("Submit is off while the order says the licence is invalid", () => {
  assert.equal(licenceStopsSubmit(currentCheck(expired, null)), true);
});

test("Submit goes off when the API refuses the licence on an open page", () => {
  const check = currentCheck(undefined, expired);
  assert.equal(check?.message, expired.message);
  assert.equal(licenceStopsSubmit(check), true);
});

test("Submit is on again once a save answers without a check", () => {
  assert.equal(licenceStopsSubmit(currentCheck(undefined, null)), false);
});

test("another refusal is not a licence problem", () => {
  assert.equal(currentCheck(undefined, ranTest), undefined);
  assert.equal(currentCheck(ranTest, null), ranTest);
  assert.equal(licenceStopsSubmit(ranTest), false);
});
