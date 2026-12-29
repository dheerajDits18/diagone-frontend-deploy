import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILT_IN_ROLES } from "@/lib/rbac";
import { homeOf, matchRoute, routeAllowed, ROUTES } from "@/lib/routes";
import type { RoleDefinition } from "@/types/rbac";

const dashboard = matchRoute("dashboard").def!;
const custom = (over: Partial<RoleDefinition>): RoleDefinition => ({
  ...BUILT_IN_ROLES.operations,
  key: "front_office",
  builtIn: false,
  shared: false,
  ...over,
});

test("only the owner and the Super Admin have a dashboard (OP8)", () => {
  for (const role of Object.values(BUILT_IN_ROLES)) {
    const has = role.key === "company_owner" || role.key === "superadmin";
    assert.equal(routeAllowed(dashboard, role), has, role.key);
    assert.equal(homeOf(role), has ? "dashboard" : "orders", role.key);
  }
});

test("a custom role never gets the dashboard, even with every permission", () => {
  const role = custom({
    permissions: [
      ...BUILT_IN_ROLES.operations.permissions,
      "company:profile",
      "test:manage",
    ],
  });
  assert.equal(routeAllowed(dashboard, role), false);
  assert.equal(homeOf(role), "orders");
});

test("a role that cannot open Orders starts on a screen it can open, or none", () => {
  assert.equal(homeOf(custom({ permissions: ["user:manage"] })), "users");
  assert.equal(homeOf(custom({ permissions: [] })), null);
});

test("every home page is one the role can open, so there is no redirect loop", () => {
  for (const role of Object.values(BUILT_IN_ROLES)) {
    const { def } = matchRoute(homeOf(role)!);
    assert.ok(def && routeAllowed(def, role), role.key);
  }
});

test("the revenue pages are hidden from everyone (OP9)", () => {
  assert.equal(ROUTES.filter((r) => r.title === "Revenue").length, 0);
  for (const path of ["dashboard-revenue", "revenue-abc"])
    assert.equal(matchRoute(path).def, null);
});
