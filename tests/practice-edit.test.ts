import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addressError,
  patientContactError,
  patientPatch,
  practicePatch,
} from "@/lib/practice-edit";
import type { Patient, Practice } from "@/types/domain";

const practice = {
  id: "p1",
  name: "Larkmere",
  phone: "(512) 555-0100",
  website: "https://a.example",
  status: "active",
  billingType: "by_test",
  billingAddress: {
    line1: "1 Main",
    city: "Austin",
    state: "TX",
    zip: "78701",
  },
} as Practice;

test("a save sends only what changed, and never the status or billing", () => {
  assert.deepEqual(practicePatch(practice, { ...practice }), {});
  assert.deepEqual(
    practicePatch(practice, {
      ...practice,
      phone: "(512) 555-0199",
      status: "inactive",
      billingType: "by_patient",
      transactionId: "x",
    }),
    { phone: "(512) 555-0199" },
  );
});

test("the company's save also sends status, billing, two-factor and transaction ID", () => {
  assert.deepEqual(practicePatch(practice, { ...practice }, true), {});
  assert.deepEqual(
    practicePatch(
      practice,
      {
        ...practice,
        phone: "(512) 555-0199",
        status: "inactive",
        billingType: "by_patient",
        requiresTwoFactor: true,
        transactionId: " T-1 ",
      },
      true,
    ),
    {
      phone: "(512) 555-0199",
      status: "inactive",
      billingType: "by_patient",
      requiresTwoFactor: true,
      transactionId: "T-1",
    },
  );
});

test("an emptied optional field is cleared, not sent as empty text", () => {
  assert.deepEqual(practicePatch(practice, { ...practice, website: "" }), {
    website: null,
  });
  assert.deepEqual(
    practicePatch(practice, {
      ...practice,
      billingAddress: { line1: "", city: "", state: "TX", zip: "" },
    }),
    { billingAddress: null },
  );
  assert.deepEqual(practicePatch(practice, { ...practice, taxId: "" }), {});
});

test("a billing address is whole or empty", () => {
  assert.equal(addressError(undefined), null);
  assert.equal(addressError(practice.billingAddress), null);
  assert.equal(
    addressError({ line1: "", city: "", state: "TX", zip: "" }),
    null,
  );
  assert.ok(addressError({ line1: "1 Main", city: "", state: "TX", zip: "" }));
});

test("a patient edit leaves out unchanged fields", () => {
  const p = {
    id: "x",
    mrn: "m",
    practiceId: "p1",
    firstName: "Ann",
    email: "",
    address: { line1: "", city: "", state: "TX", zip: "" },
  } as Patient;
  const { id: _i, mrn: _m, ...rest } = p;
  void _i;
  void _m;
  const patch = patientPatch(p, { ...rest, firstName: "Anne" });
  assert.deepEqual(patch, { firstName: "Anne" });
  assert.equal(patientContactError(patch), null);
  assert.ok(patientContactError(rest));
});
