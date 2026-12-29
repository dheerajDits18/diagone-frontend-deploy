// Lets Node's own test runner load the app's "@/..." imports. No package is needed.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

const root = new URL("../", import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/")) return next(specifier, context);
    const base = new URL(specifier.slice(2), root).href;
    const found = [".ts", "/index.ts"]
      .map((end) => base + end)
      .find((url) => existsSync(new URL(url)));
    return next(found ?? base, context);
  },
});
