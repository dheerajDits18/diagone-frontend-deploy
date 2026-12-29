# CLAUDE.md

@AGENTS.md

<!-- Claude Code reads this file. The shared rules live in AGENTS.md so other coding tools can use them too, and so Next.js can keep its own notes there. Put only Claude-specific notes below. -->

## Before you start a task

1. Find the requirement in `docs/frd.md` (IDs such as O1, F2, R5, P3). It says what must be true.
2. Read the matching part of `docs/specs.md`. It says how, and lists known faults in the code (W1, W2...).
3. Check `docs/plan.md` for the due date and owner.

If these disagree with older design documents, these win. If a line is marked `[GUESS]`, ask before building on it.

## While you work

- Plan first when a change touches sign-in, the server routes in `app/api/`, or how data is loaded.
- Check the API's real response shape at `/api/docs` or in `types/domain.ts`. Do not guess field names.
- Run `npx prettier --write <files you changed>` before you finish (config: `.prettierrc.json`). Do not run `npm run format` on the whole repo unless asked.
- Finish with `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`, then open the screen and use it. No test covers the screens, so say what you checked by hand.
