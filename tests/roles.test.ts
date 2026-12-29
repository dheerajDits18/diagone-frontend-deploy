import assert from "node:assert/strict";
import { test } from "node:test";
import { seedRoles } from "@/lib/rbac";

test("Lab Specialist is listed once, with the API's permissions", () => {
  const roles = seedRoles().filter((r) => r.key === "lab_specialist");
  assert.equal(roles.length, 1);
  // The same five as the built-in role in diagone-api's src/modules/rbac/catalog.ts.
  assert.deepEqual([...roles[0].permissions].sort(), [
    "order:view_assigned",
    "phi:reveal",
    "report:sign_lab",
    "report:view_final",
    "results:view",
  ]);
  assert.equal(roles[0].scope, "location");
  assert.equal(roles[0].builtIn, true);
});
