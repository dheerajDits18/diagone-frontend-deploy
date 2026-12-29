import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILT_IN_PERMISSION_DEFS, BUILT_IN_ROLES } from "@/lib/rbac";
import {
  companyPermissions,
  isOwnRole,
  notHeld,
  scopeFits,
} from "@/lib/role-rules";

test("a company edits its own roles, never a shared built-in one", () => {
  assert.equal(isOwnRole(BUILT_IN_ROLES.operations), false);
  assert.equal(isOwnRole({ shared: false }), true);
});

test("a saved role stays on its side: clinic or company", () => {
  assert.equal(scopeFits("practice", "practice"), true);
  assert.equal(scopeFits("all", "practice"), false);
  assert.equal(scopeFits("practice", "operator"), false);
  assert.equal(scopeFits("assigned", "operator"), true);
});

test("platform permissions are never offered to a company role", () => {
  const keys = companyPermissions(BUILT_IN_PERMISSION_DEFS).map((p) => p.key);
  assert.ok(keys.includes("order:create"));
  assert.ok(keys.includes("role:manage"));
  for (const key of ["company:manage", "catalog:manage", "user:impersonate"])
    assert.ok(!keys.includes(key), key);
});

test("an owner can copy Operations, but not a role with permissions they lack", () => {
  // As the API builds the owner role: everything operations holds, and more.
  const held = [...BUILT_IN_ROLES.operations.permissions, "role:manage"];
  assert.deepEqual(notHeld(BUILT_IN_ROLES.operations, held), []);
  assert.ok(
    notHeld(BUILT_IN_ROLES.technician, held).includes("testing:perform"),
  );
});
