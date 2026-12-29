import type { AuditEvent } from "@/types/domain";

type Wording = Pick<AuditEvent, "action" | "detail">;
type Entry = Wording & Partial<Pick<AuditEvent, "actorName" | "actorRole">>;

/*
 * Plain words for activity entries whose saved text is too technical. The saved record keeps its own
 * wording (the API still searches that), so entries from before this change read the same way.
 */

const SYSTEM_ACTORS: Record<string, string> = {
  Auth: "Sign-in system",
  "Hold sweeper": "Automatic booking check",
  "Delivery worker": "Report delivery",
};

const ROLE_SCOPES: Record<string, string> = {
  practice: "sees their own clinic only",
  assigned: "sees only the orders assigned to them",
  location: "sees only their own locations",
  all: "sees the whole company",
};

/** Field names that do not read well once split into words. */
const FIELDS: Record<string, string> = {
  practiceId: "clinic",
  referringProviderId: "referring provider",
  officeExt: "office extension",
  licenceExpiresOn: "licence expiry date",
  dob: "date of birth",
  mrn: "MRN",
  npi: "NPI",
  ptan: "PTAN",
  cpt: "CPT code",
  taxId: "tax ID",
  transactionId: "transaction ID",
};

const own = <T>(map: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(map, key) ? map[key] : undefined;

/** "firstName, practiceId" as "first name, clinic". */
const fieldNames = (list: string) =>
  list
    .split(", ")
    .map(
      (f) =>
        own(FIELDS, f) ??
        f
          .replace(/Ids$/, "s")
          .replace(/Id$/, "")
          .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
          .toLowerCase(),
    )
    .join(", ");

const ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const IDS = new RegExp(`${ID}(?:, ${ID})*`, "gi");
const UNNAMED = new RegExp(`\\b(user|owner|company|order) ${ID}`, "gi");

/** The API has already put in the names it knows. An ID that is left means nothing to a reader. */
function withoutIds(detail: string): string {
  const text = detail.replace(UNNAMED, (_, noun: string) => {
    const article = /^o/i.test(noun) ? "an" : "a";
    const words = `${article} ${noun.toLowerCase()}`;
    return /^[A-Z]/.test(noun)
      ? words[0].toUpperCase() + words.slice(1)
      : words;
  });
  if (text.search(IDS) < 0) return text;
  const rest = text.replace(IDS, "").replace(/^[\s:]+|[\s:]+$/g, "");
  return rest[0] ? rest[0].toUpperCase() + rest.slice(1) : "";
}

/** What part of the app a refused request was for: "/api/v1/orders/:id" is "orders". */
function areaOf(route: string): string {
  const parts = route
    .replace(/^\S+ /, "")
    .replace(/^\/?(api\/v\d+\/)?/, "")
    .split("/");
  const area = parts[0] === "admin" ? parts[1] : parts[0];
  return area === "audit" ? "activity log" : (area ?? "").replace(/-/g, " ");
}

/** By saved action: the plain action, if it changes, and the plain detail. */
const PLAIN: Record<string, (detail: string) => Partial<Wording>> = {
  "Refresh token reuse": (d) => {
    const who = /^Token family revoked for user (.+?)\.?$/.exec(d)?.[1];
    return {
      action: "Signed out for safety: an old sign-in was used again",
      detail: who ? `User: ${who}` : "",
    };
  },
  "Impersonation started": (d) => {
    const [, who, role] = /^Acting as user (.+) \(([^()]*)\)\.$/.exec(d) ?? [];
    return who && !new RegExp(ID, "i").test(who)
      ? { action: `Signed in on behalf of ${who}`, detail: `Role: ${role}` }
      : {
          action: "Signed in on behalf of another user",
          detail: role ? `Role: ${role}` : "",
        };
  },
  "Access refused": (d) => {
    const [, who, route] =
      /^(.+?) was refused ([A-Z]+ \/\S*): it (?:needs|is for) .+$/.exec(d) ??
      [];
    if (!who)
      return {
        detail: d.replace("outside their scope", "not one of their orders"),
      };
    const verb = route.startsWith("GET ") ? "open" : "do";
    const area = areaOf(route);
    return {
      detail: `${who} tried to ${verb} something their role doesn't allow${area ? ` (${area})` : ""}.`,
    };
  },
  "Signing refused": (d) => ({
    detail: d.replace(/ \([A-Z][A-Z0-9_]*\):/, ":"),
  }),
  "Hold released": (d) => ({
    action: "Reserved time released",
    detail: d.replace("The window was freed", "The time is free again"),
  }),
  "Report e-signed": (d) => ({
    detail: d.replace(
      /^Attestation recorded as the (.+?) signature \(.*\)\.$/,
      "Signature recorded as the $1.",
    ),
  }),
  "Testing information signed": (d) => ({
    detail: d.replace(
      /Document v(\d+) locked/,
      "Version $1 signed and can no longer be changed",
    ),
  }),
  "User updated": (d) => ({ detail: changedFields(d, " changed: ") }),
  "Patient details updated": (d) => ({ detail: changedFields(d, "Changed: ") }),
  "Practice updated": (d) => ({ detail: changedFields(d, ": ") }),
  "Company letterhead updated": (d) => ({
    detail: changedFields(d, " changed: "),
  }),
  "Test updated": (d) => ({
    detail: `Changed: ${fieldNames(d.slice(d.lastIndexOf(": ") + 2))}`,
  }),
  "Test published": (d) => ({ detail: changedFields(d, ": ") }),
  "Technician skills updated": (d) => {
    const count = d.match(new RegExp(ID, "gi"))?.length;
    return count
      ? {
          detail: d.replace(IDS, `${count} ${count === 1 ? "test" : "tests"}`),
        }
      : {};
  },
  "Role created": (d) => ({
    detail: withoutRoleKey(d).replace(
      /, scope (\w+),/,
      (all, scope: string) => {
        const words = own(ROLE_SCOPES, scope);
        return words ? `, ${words},` : all;
      },
    ),
  }),
  "Role updated": (d) => ({ detail: withoutRoleKey(d) }),
  "Role deleted": (d) => ({ detail: withoutRoleKey(d) }),
};

/** Puts the field names after the last `marker` in plain words. */
function changedFields(detail: string, marker: string): string {
  const at = detail.lastIndexOf(marker);
  if (at < 0) return detail;
  const start = at + marker.length;
  const list = detail.slice(start).replace(/\.$/, "");
  return `${detail.slice(0, start)}${fieldNames(list)}.`;
}

const withoutRoleKey = (detail: string) =>
  detail.replace(/ \([a-z0-9_-]+\)(?=[,:.])/, "");

const ON_BEHALF = / \(impersonated by ([^()]+)\)$/;

/** The entry in the words to show. Text that is already plain stays as it was saved. */
export function activityText<T extends Entry>(entry: T): T {
  const actingFor = ON_BEHALF.exec(entry.detail)?.[1];
  const saved = entry.detail.replace(ON_BEHALF, "");
  const plain = own(PLAIN, entry.action)?.(saved);
  let detail = withoutIds(plain?.detail ?? saved);
  if (actingFor) {
    const who = new RegExp(ID, "i").test(actingFor)
      ? "someone else"
      : actingFor;
    detail = `${detail} (done by ${who} on their behalf)`.trim();
  }
  const actor =
    entry.actorRole === "System" && entry.actorName
      ? own(SYSTEM_ACTORS, entry.actorName)
      : undefined;
  return {
    ...entry,
    action: plain?.action ?? entry.action,
    detail,
    ...(actor ? { actorName: actor } : {}),
  };
}
