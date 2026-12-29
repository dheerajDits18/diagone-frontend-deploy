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

const ID = "01a2bc59-8a23-7a91-8abd-65e98fa2b561";
const HASH = `sha256:${"f8".repeat(32)}`;

/** [saved action, saved detail, shown detail, shown action if it differs] */
const WORDING: [string, string, string, string?][] = [
  [
    "Impersonation started",
    "Acting as user Jane Merry (Diagone Operations).",
    "Role: Diagone Operations",
    "Signed in on behalf of Jane Merry",
  ],
  [
    "Impersonation started",
    `Acting as user ${ID} (Diagone Operations).`,
    "Role: Diagone Operations",
    "Signed in on behalf of another user",
  ],
  [
    "Access refused",
    "Technician was refused GET /api/v1/orders/:id: it needs order:view_all or order:view_assigned.",
    "Technician tried to open something their role doesn't allow (orders).",
  ],
  [
    "Access refused",
    "Technician was refused POST /api/v1/admin/companies: it is for Super Admins only.",
    "Technician tried to do something their role doesn't allow (companies).",
  ],
  [
    "Access refused",
    `Technician was refused order ${ID}: outside their scope.`,
    "Technician was refused an order: not one of their orders.",
  ],
  [
    "Access refused",
    "Technician was refused the Users screen.",
    "Technician was refused the Users screen.",
  ],
  [
    "Signing refused",
    "Doctor was refused signing the report (LICENCE_EXPIRED): Your licence has expired.",
    "Doctor was refused signing the report: Your licence has expired.",
  ],
  [
    "Hold released",
    "No decision before the release time. The window was freed; pick a new one.",
    "No decision before the release time. The time is free again; pick a new one.",
    "Reserved time released",
  ],
  [
    "Report e-signed",
    `Attestation recorded as the lab specialist's signature (${HASH}).`,
    "Signature recorded as the lab specialist's.",
  ],
  [
    "Testing information signed",
    "Technician signature captured. Document v2 locked.",
    "Technician signature captured. Version 2 signed and can no longer be changed.",
  ],
  [
    "User updated",
    "User Jane Merry changed: firstName, practiceId, roleId, licenceExpiresOn.",
    "User Jane Merry changed: first name, clinic, role, licence expiry date.",
  ],
  [
    "Patient details updated",
    "Changed: dob, lastName.",
    "Changed: date of birth, last name.",
  ],
  [
    "Practice updated",
    "Larkmere: East: status, taxId, billingAddress.",
    "Larkmere: East: status, tax ID, billing address.",
  ],
  ["Test updated", `${ID}: name, cpt`, "Changed: name, CPT code"],
  [
    "Technician skills updated",
    `Tara Nguyen: ${ID}, ${ID}`,
    "Tara Nguyen: 2 tests",
  ],
  [
    "Role created",
    "Front desk (front_desk), scope practice, 5 permission(s).",
    "Front desk, sees their own clinic only, 5 permission(s).",
  ],
  ["Role deleted", "Front desk (front_desk).", "Front desk."],
  ["Result file downloaded", ID, ""],
  ["Order viewed", `${ID} opened.`, "Opened."],
  [
    "Sign-in failed",
    `Failed sign-in for user ${ID}.`,
    "Failed sign-in for a user.",
  ],
  [
    "Order cancelled",
    "Patient moved away. (impersonated by Sam Lee)",
    "Patient moved away. (done by Sam Lee on their behalf)",
  ],
  [
    "User updated",
    `User Jane Merry changed: lastName. (impersonated by ${ID})`,
    "User Jane Merry changed: last name. (done by someone else on their behalf)",
  ],
];

for (const [action, detail, shown, shownAction] of WORDING)
  test(`plain words for "${action}": ${shown || "no detail"}`, () => {
    assert.deepEqual(activityText({ action, detail }), {
      action: shownAction ?? action,
      detail: shown,
    });
  });

test("the system's own names are plain, and a person's name is never changed", () => {
  const by = (actorName: string, actorRole: string) =>
    activityText({ action: "Signed in", detail: "", actorName, actorRole })
      .actorName;
  assert.equal(by("Auth", "System"), "Sign-in system");
  assert.equal(by("Hold sweeper", "System"), "Automatic booking check");
  assert.equal(by("Delivery worker", "System"), "Report delivery");
  assert.equal(by("Auth", "Technician"), "Auth");
});
