# AGENTS.md: Diagone frontend

Diagone is a Ditstek product sold to vestibular testing operators. A clinic orders tests, the operator confirms and runs them, and the clinic's doctor signs the report. The goal is a demo on 22 Jan 2027 of four flows: order, confirm and assign, result upload, report PDF.

Next.js 16.5 (App Router), React 19, strict TypeScript, Tailwind 4, Radix with shadcn-style components, sonner for messages. Hosted on Vercel.

## Commands

| Task                 | Command                                                                                |
| -------------------- | -------------------------------------------------------------------------------------- |
| Install              | `npm install`                                                                          |
| Set up               | Copy `.env.example` to `.env.local`. It holds `API_BASE_URL`, used only on the server. |
| Run                  | `npm run dev` (port 3000)                                                              |
| Build, run built app | `npm run build`, `npm run start`                                                       |
| Lint                 | `npm run lint`                                                                         |
| Type check           | `npm run typecheck`                                                                    |
| Unit tests           | `npm test`                                                                             |
| Format changed files | `npx prettier --write <files>` (`npm run format` does the whole repo; ask first)       |

Tests of the rules in `lib/` are in `tests/` and use Node's own test runner (`npm test`, Node 22.15 or later). Nothing tests the screens and there is no CI yet. Ask before adding a test package.

## What is real today

**Only sign-in uses the API.** Every order, patient, result and report still comes from `mockData/` through `context/DataStore.tsx`, and is saved in the browser's `localStorage`. The main job is to replace that for the four flows.

## Where things are

```
app/(portal)/       one catch-all page; screens are chosen by lib/routes.ts
app/api/auth/       server routes that call the API and hold the tokens
components/ui/      base components
components/layout/  app shell, sidebar, sign-in
components/shared/  forms, FileDrop, SignaturePad, status pills
context/            DataStore (sample data), AuthContext, Router
features/<area>/    screens
lib/server/auth.ts  API calls and cookies, server only
lib/                routes, permissions, dates, scheduling, selectors
types/              domain.ts, rbac.ts: shared with the API's src/contracts/
```

| Flow               | Files                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------- |
| Order              | `features/orders/NewOrderWizard.tsx`, `PatientForm.tsx`, `OrdersList.tsx`, `OrderDetail.tsx` |
| Confirm and assign | `features/orders/OrderDetail.tsx` (insurance, `AssignTechnician`), `OrderActions.tsx`        |
| Result upload      | `features/testing/TestResult.tsx`, `components/shared/SignaturePad.tsx`, `FileDrop.tsx`      |
| Report             | `features/diagnosis/DoctorTestResult.tsx`, `features/orders/Documents.tsx`                   |

## Calling the API

- The browser calls this app's own `/api/...` routes. Those call the API with the token. **Never** send a token to the browser or call the API from it directly.
- `lib/server/auth.ts` already refreshes an expired token and retries. Reuse it for data routes. It handles JSON only, so files need their own handling.
- Refresh once at a time. Using an old refresh token cancels the whole session.
- Keep the same-origin check on every route that changes data.
- Responses are `{ success, data, message?, meta? }`. Errors add `error.code`. Show a plain message for each code, and keep what the user typed.
- Lists take `limit` and `offset`. Money is in cents. Dates are `YYYY-MM-DD`.
- Send `version` when editing an order. On `VERSION_CONFLICT`, reload and tell the user.

## Moving a screen from sample data to the API

1. Load and save through the API. Handle loading, empty and error states.
2. Remove its use of `useData()`, `@/mockData`, `lib/lookups.ts` and `lib/selectors.ts`. The last two read sample data too.
3. Lists of tests, locations, ICD-10 codes, questions and decline reasons come from `GET /reference`.
4. Remove `DEMO_TODAY`, `DEMO_NOW` and `demoNowStamp()` from it. They fix the date at 15 Dec 2026.
5. Do not work out status, slots, holds, due dates, closed days or order numbers in the browser. The API returns them. Show deadline times in the location's time zone (`fmtStampIn` in `lib/dates.ts`), and use `todayIn` or `todayAt` in `lib/deadlines.ts` for today at a location.
6. Never write patient or order data to `localStorage` or `sessionStorage`.
7. Delete sample data that nothing uses any more. Add no new sample data.

## Rules that must hold

- Synthetic patients only. The hosting has no BAA.
- Never commit passwords, keys or `.env` files.
- Disable the button while a submit, confirm, upload or finalize is running.
- Do not say something was sent, emailed or faxed unless it was. Several messages in the sample screens do.
- A new screen goes in `lib/routes.ts` with its permission. The menu and access checks both read that file. Hiding a button is not security; the API decides.
- Show the operator's name from one setting. Do not type a company name into a screen.

## Scope

Build only what `docs/frd.md` lists. Hide the fax, invoice, revenue, user, role and practice screens for the demo. Do not extend or delete them, except the super admin screens below.

**Super admin (SA1 to SA12).** A super admin signs in to a separate platform view: dashboard, companies and role templates, built from `/admin/*` and `/roles` on the API. They never see a company's patients or orders. The owner's set-password link is shown once in a dialog and never stored in the browser. A company user sees only their company; the top bar shows its name from `SessionProfile.company`.

"Operator" means the company that buys Diagone. Names such as `diagoneLocations` and the `operations` role mean the operator's. Do not rename them without asking.

## Pull requests

- One branch and pull request per task, naming the IDs it covers.
- A change to `types/` must match the API's `src/contracts/`.
- Ask before adding a dependency, changing sign-in, or deploying.

<!-- The two blocks below are written by `next dev`. Leave them as they are. -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
