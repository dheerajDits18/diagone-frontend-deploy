import {
  kindMayHold,
  type Permission,
  type PermissionDefinition,
  type RoleDefinition,
  type RoleKind,
  type RoleScope,
} from "@/types/rbac";
import { shownPermissions } from "@/lib/rbac";

/** What the role screens offer a company user. The API decides; these keep a refused choice off the screen. */

/** A company changes only its own roles. A shared built-in role is copied instead (SA10). */
export const isOwnRole = (role: Pick<RoleDefinition, "shared">): boolean =>
  !role.shared;

/** The kind the API gives a new role with this scope. */
export const kindForScope = (scope: RoleScope): RoleKind =>
  scope === "practice" ? "practice" : "operator";

/** A saved role keeps its kind, so it cannot move between the clinic's scope and the company's. */
export const scopeFits = (scope: RoleScope, kind: RoleKind): boolean =>
  kindForScope(scope) === kind;

/** The permissions a company role may hold: never the platform's. */
export const companyPermissions = (
  defs: PermissionDefinition[],
): PermissionDefinition[] =>
  shownPermissions(defs).filter((p) => kindMayHold("operator", p.appliesTo));

/** The permissions of a role that the signed-in person does not hold. With any, the API refuses a copy (SA11). */
export const notHeld = (
  role: Pick<RoleDefinition, "permissions">,
  held: Permission[],
): Permission[] => role.permissions.filter((p) => !held.includes(p));
