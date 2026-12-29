import { ROLE_KEY_RULE } from "@/lib/rbac";

/** A role key made from its name. */
export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^[^a-z]+/, "")
    .slice(0, 40)
    .replace(/_+$/g, "");

/** The same rules as the API's. `takenKeys` are the keys of every role the company sees. */
export const roleErrors = (
  f: { key: string; label: string },
  takenKeys: string[],
) => ({
  key: !ROLE_KEY_RULE.test(f.key)
    ? "2 to 40 lower-case letters, digits or underscores, starting with a letter."
    : takenKeys.includes(f.key)
      ? "A role with this key already exists. Choose another name or key."
      : null,
  label: f.label.trim().length < 2 ? "Enter a role name." : null,
});
