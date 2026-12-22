# Prompt: Apply light/dark theme styling to a file or section

Copy everything below the line into chat, then attach or paste the **file path(s)** and optional **line range / component name**.

---

**Task:** Apply this project’s **class-based light/dark** styling to the attached file(s) or section.

**Follow (do not skip):**

1. Read [docs/standards/frontend/css.md](./css.md) — section **“Class-based light/dark (Tailwind v4 + next-themes) — implementation reference”**.
2. **Tokens first:** replace `text-white`, `border-white/*`, `bg-white/*` (and similar dark-only hardcoding) with semantic tokens (`text-foreground`, `text-muted-foreground`, `border-border`, `bg-card`, `text-sidebar-foreground` in sidebar, etc.) where appropriate.
3. **Dual theme:** where light and dark must differ explicitly, use **`light:`** + **`dark:`** pairs (both variants are defined in `app/globals.css`). Do not rely on OS `prefers-color-scheme` for app theme.
4. **Dark unchanged:** keep existing dark/glass appearance by moving or preserving styles under **`dark:`** on shared primitives; do not redesign unrelated UI.
5. **Scope:** only change what’s needed for theming in the **specified file(s)/section**; no unrelated refactors.
6. **Quality:** fix any linter issues in touched files; respect SonarQube rules (no `any`, etc.).

**Inputs I will provide:**

- File(s): `[path or paste]`
- Optional: lines `[start-end]` or component: `[name]`
- Optional note: `[e.g. “table rows only”, “sidebar only”]`

**Deliverable:** implemented code + brief list of what changed.

---

_End of prompt._
