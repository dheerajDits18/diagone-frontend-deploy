import type { AuditEvent } from "@/types/domain";

type Wording = Pick<AuditEvent, "action" | "detail">;

/**
 * Plain words for activity entries whose saved text is too technical. The saved record keeps its own
 * wording (the API still searches that), so entries from before this change read the same way.
 */
const PLAIN: Record<string, (detail: string) => Wording> = {
  "Refresh token reuse": (detail) => {
    const who = /^Token family revoked for user (.+?)\.?$/.exec(detail)?.[1];
    return {
      action: "Signed out for safety: an old sign-in was used again",
      detail: who ? `User: ${who}` : "",
    };
  },
};

/** The words to show for an activity entry. Every other entry is shown as it was saved. */
export function activityText<T extends Wording>(entry: T): T {
  return Object.hasOwn(PLAIN, entry.action)
    ? { ...entry, ...PLAIN[entry.action](entry.detail) }
    : entry;
}
