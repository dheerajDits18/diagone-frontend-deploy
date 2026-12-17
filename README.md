# Diagone frontend mockup

An interactive, front-end-only mockup of the Diagone diagnostic testing platform. Every flow runs on a mock relational dataset held in the browser, so you can click through the full order lifecycle without a backend.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm run build          # static export to out/
npm run start          # serve the built export from out/
npm run build:single   # one self-contained HTML file at dist/diagone.html
npm run typecheck && npm run lint
```

## Hosted API authentication

Local development uses `.env.local` with `NEXT_PUBLIC_API_BASE_URL` pointing to the hosted API. Authentication calls `/auth/login`, `/auth/me`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password`, and `/auth/impersonate/{userId}`. Password reset accepts a `token` or `resetToken` query parameter; change-password and impersonation controls are available after sign-in. Super Admins can stop impersonating to restore their original session.

Access and refresh tokens are kept in `sessionStorage` for the current browser tab. The API must allow browser requests from the frontend origin through CORS. `DATABASE_URL` belongs in the backend service's environment (for example, Render's environment settings); this project is a static frontend and must not connect directly to the database. Only authentication is connected to the hosted API so far; the portal's operational data still comes from its local mock store.

Node 20+ is needed. State is saved in `localStorage`. Use **Reset demo data** in the sidebar to start over.

The demo clock is fixed at **Tue 15 Dec 2026, 09:30**, so holds, deadlines and overdue reports stay the same every time you run it.

## Roles

In demo mode, the role switcher changes the persona. With API authentication enabled, the active role comes from `/auth/me` and the switcher is read-only. The roles from the brief map to Diagone's model like this:

| Brief role | Diagone role | Persona | Scope |
| --- | --- | --- | --- |
| Clinic Admin, Front-Desk Staff | Clinic Admin / Staff | Ana Torres, Lakeside ENT | Own practice's orders, patients, reports, settings |
| Doctor | Referring Doctor | Dr. Maya Patel | Orders they referred; diagnosis worklist; sign and finalize reports |
| Equipment / Test Provider | Diagone Technician | Jordan Lee, Austin South | Assigned appointments only; runs tests, uploads results |
| (added) | Diagone Operations / Admin | Priya Natarajan | All orders, insurance, booking, intake, schedule, delivery, invoices, audit |
| (added) | Super Admin | Morgan Hale, Diagone HQ | Everything, plus Roles & permissions |

Switching roles re-checks the current route. If the new role cannot see it, you are sent to that role's dashboard and a toast says why.

### Dynamic roles and permissions

Roles and permissions are data, not code. They live in the data store (`roles`, `permissions`), mirroring the API's `role`, `permission` and `role_permission` tables, and use the same contract (`types/rbac.ts` is identical to the backend's `src/contracts/rbac.ts`).

- **Super Admin** passes every permission check, including permissions created later. Its role cannot be edited or deleted.
- **Roles & permissions** (admin menu, needs `role:manage`) lists every role. *New role* sets a name, key, data scope (own practice, assigned sessions, Diagone locations or everything) and ticks permissions grouped by module. Built-in roles can be edited but not deleted. A non-Super Admin can only grant permissions they hold.
- The **Permissions** tab adds custom `module:action` keys and can grant them to roles straight away.
- The **role switcher** lists every role, custom roles included, so you can try a role the moment you create it. A custom role uses the portal that fits its scope (back office, practice staff, doctor or technician) and only shows the screens its permissions allow.
- Route guards (`lib/routes.ts` → `routeAllowed`) and `useAuth().can()` read the live role, so permission edits apply immediately.
- *Users → Add new* has a **Portal access** field that assigns a role to the user.

## Screens

The layout, forms and fields follow the Topple mockup PDF (navy sidebar, blue primary actions, red tab underline), with Diagone's own rules wherever the two differ.

| Module | Who sees it | What it has |
| --- | --- | --- |
| Dashboard | All | Role-specific KPIs, charts, upcoming appointments, revenue by practice (ops) |
| Schedule | Ops, clinic, technician | Ops month/week/day with open and booked counts per location, create slot, bulk upload; clinic month list; technician week grid |
| Orders | All | Role-specific columns, status/location/date filters, attachment menu, order detail tabs (Appointment, Patient info, Order info, Insurance, Documents, Activity log) |
| New order | Clinic, ops | Full-screen 5-step wizard: patient, tests and ICD codes, location and time, uploads, review. Save as draft |
| Fax | Ops | Inbox and processed tabs, caller ID matching, tags, place order from a fax in a split-screen view |
| Test result | Technician | Medical history questionnaire with signatures, per-test performed or declined with declination signature, PDF uploads, preview and submit |
| Diagnosis | Doctor | 15-field diagnosis form beside the read-only test results, preview, confirm and finalize |
| Practices | Ops, clinic | Practice list, practice detail (overview, contacts, roles, locations, documents, pricing), onboarding wizard, providers, patients, daily summary |
| Users | Ops | Users, groups, role permission matrix, activity log |
| Invoice | Ops | Generate, issue, void, mark settled offline, export CSV |
| Training, Message | All | Courses by role; message threads |

## Lifecycle walkthrough

The **Lifecycle guide** button in the top bar runs the same steps:

1. **Clinic**: New order. Five steps cover the patient, tests, location (nearest in the same state), time (5 pooled 90-minute windows) and review.
2. **Operations**: Order detail, Insurance tab. Verify per test. The booking is held until the deadline 2 business days before and released 1 business day before if not covered.
3. **Operations**: Confirm with the patient (call-patient banner) and assign a technician by location and skills.
4. **Operations**: Fax. Turn a fax referral into an order; the operator picks the date, time and technician.
5. **Technician**: Perform test. Medical history, performed or declined per test, PDF uploads, e-signatures, submit.
6. **Doctor**: Orders, Finalize. Fill in the diagnosis, confirm and finalize. Delivery by email and fax is simulated, and failed deliveries can be resent from the order.
7. **Operations**: Invoices (generated and tracked offline, no payments taken) and the activity log.

## Deviations from the mockup PDF

- No practice types, machine inventory, Neuroflex ID or EMR (ModMed) upload. The EMR column is replaced with delivery status icons.
- No in-app payments. Invoices are marked settled offline.
- One provider (Diagone), so there is no provider selection.

## Architecture

```
app/                    Next.js entry (static export, one client-rendered page)
components/ui/          shadcn-style primitives (Radix + cva + tailwind-merge)
components/layout/      AppShell, Sidebar, TopBar, role switcher, SessionTimer, RouteOutlet
components/shared/      StatusPill, MaskedField, Form fields, FileDrop, SignaturePad, Charts, EmptyState
features/<module>/      dashboard, schedule, orders, fax, testing, diagnosis, practices, users, invoice, training, message
context/                DataStore (actions + persistence), AuthContext, hash Router
lib/                    rbac, routes registry, scheduling engine, selectors, dates
types/                  domain.ts, rbac.ts (strict interfaces)
mockData/               locations, tests, practices, staff, patients, orders, intake, billing, activity
scripts/                build-single-file.mjs (inlines the webpack export into one HTML)
```

- **Routing.** Hash routes such as `#orders` and `#order-DG-24117` come from one route registry. Each route declares the permissions it needs, so the sidebar, the guards and deep links all agree.
- **RBAC.** Checks happen at three levels: route, record (practice, referring doctor, assigned technician) and field. PHI such as DOB, phone, member ID and address is masked. Click to reveal; every reveal is written to the audit log.
- **Secure UX.** There is a 15-minute idle timeout with a 2-minute warning and a lock screen, plus audit badges on sensitive views and a log of denied access attempts.
- **State.** One store holds every action. Each action clones the state, applies the change, notifies, writes an audit event and saves to localStorage. Loading skeletons, empty states, validation and toasts are included.
- **Scheduling.** A technician is eligible when they work at the location, have every required skill, are free and are not on leave. Window capacity is pooled and reduced by unassigned holds. Background bookings make capacity realistic.

## What is simulated

There is no backend, auth provider, fax/email gateway, payment processing or ModMed integration. Uploads accept PDFs and keep only their metadata. Deliveries resolve on timers, and one seeded fax delivery fails on purpose.

The shadcn components are written by hand in `components/ui` following shadcn conventions (see `components.json`), so `npx shadcn add` works if you want more.
