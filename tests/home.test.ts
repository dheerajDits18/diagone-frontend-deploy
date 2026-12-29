import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILT_IN_ROLES } from "@/lib/rbac";
import {
  homeOf,
  matchRoute,
  NO_FEATURES,
  routeAllowed,
  ROUTES,
} from "@/lib/routes";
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
    assert.equal(routeAllowed(dashboard, role, NO_FEATURES), has, role.key);
    assert.equal(
      homeOf(role, NO_FEATURES),
      has ? "dashboard" : "orders",
      role.key,
    );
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
  assert.equal(routeAllowed(dashboard, role, NO_FEATURES), false);
  assert.equal(homeOf(role, NO_FEATURES), "orders");
});

test("a role that cannot open Orders starts on a screen it can open, or none", () => {
  assert.equal(
    homeOf(custom({ permissions: ["user:manage"] }), NO_FEATURES),
    "users",
  );
  assert.equal(homeOf(custom({ permissions: [] }), NO_FEATURES), null);
});

test("every home page is one the role can open, so there is no redirect loop", () => {
  for (const role of Object.values(BUILT_IN_ROLES)) {
    const { def } = matchRoute(homeOf(role, NO_FEATURES)!);
    assert.ok(def && routeAllowed(def, role, NO_FEATURES), role.key);
  }
});

test("the revenue pages are hidden from everyone (OP9)", () => {
  assert.equal(ROUTES.filter((r) => r.title === "Revenue").length, 0);
  for (const path of ["dashboard-revenue", "revenue-abc"])
    assert.equal(matchRoute(path).def, null);
});

const HIDDEN = ["fax", "fax-order-abc", "invoice"];

test("the fax and invoice screens are closed to every role until switched on (SA14)", () => {
  for (const role of Object.values(BUILT_IN_ROLES))
    for (const path of HIDDEN) {
      const def = matchRoute(path).def!;
      assert.equal(routeAllowed(def, role, NO_FEATURES), false, role.key);
    }
});

test("each switch opens only its own screens, and only to a role with the permission (SA14)", () => {
  const { operations, clinic } = BUILT_IN_ROLES;
  const opens = (path: string, role: RoleDefinition, on: object) =>
    routeAllowed(matchRoute(path).def!, role, { ...NO_FEATURES, ...on });
  assert.deepEqual(
    HIDDEN.map((p) => opens(p, operations, { fax: true })),
    [true, true, false],
  );
  assert.deepEqual(
    HIDDEN.map((p) => opens(p, operations, { invoice: true })),
    [false, false, true],
  );
  assert.equal(opens("fax", clinic, { fax: true }), false);
});

test("a switched-off screen is never a start page (SA14)", () => {
  const role = custom({ home: "fax", permissions: ["intake:manage"] });
  assert.equal(homeOf(role, NO_FEATURES), null);
  assert.equal(homeOf(role, { fax: true, invoice: false }), "fax");
});
