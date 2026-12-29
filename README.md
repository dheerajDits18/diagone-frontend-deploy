# Diagone frontend

An interactive mockup of the Diagone diagnostic testing platform. Authentication runs through the hosted API via Next.js server routes; operational flows still use a mock relational dataset in the browser so you can explore the full order lifecycle.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm run build          # build the Next.js server app
npm run start          # run the production Next.js server
npm run typecheck && npm run lint
```

## Hosted API authentication

Local development uses `.env.local` with server-only `API_BASE_URL` pointing to the hosted API. API authentication is the only supported sign-in mode. The browser calls same-origin `/api/auth/*` routes; Next.js forwards the documented login, me, refresh, logout, forgot/reset-password, change-password, and impersonation operations to the hosted API. Access and refresh tokens are stored in HttpOnly cookies and are never returned to client JavaScript.

`DATABASE_URL` remains on the backend service; this Next.js app calls the hosted API and does not connect directly to the database. Only authentication is connected to the hosted API so far; the portal's operational data still comes from its local mock store. Same-origin BFF calls do not require browser-to-backend CORS.

Node 20+ is needed. State is saved in `localStorage`. Use **Reset demo data** in the sidebar to start over.

The demo clock is fixed at **Tue 15 Dec 2026, 09:30**, so holds, deadlines and overdue reports stay the same every time you run it.

## Roles

The active role always comes from `/auth/me`; there is no local role switcher. The roles from the brief map to Diagone's model like this:

| Brief role                     | Diagone role               | Persona                  | Scope                                                                       |
| ------------------------------ | -------------------------- | ------------------------ | --------------------------------------------------------------------------- |
| Clinic Admin, Front-Desk Staff | Clinic Admin / Staff       | Ana Torres, Lakeside ENT | Own practice's orders, patients, reports, settings                          |
| Doctor                         | Referring Doctor           | Dr. Maya Patel           | Orders they referred; diagnosis worklist; sign and finalize reports         |
| Equipment / Test Provider      | Diagone Technician         | Jordan Lee, Austin South | Assigned appointments only; runs tests, uploads results                     |
| (added)                        | Diagone Operations / Admin | Priya Natarajan          | All orders, insurance, booking, intake, schedule, delivery, invoices, audit |
| (added)                        | Super Admin                | Morgan Hale, Diagone HQ  | Everything, plus Roles & permissions                                        |

Switching roles re-checks the current route. If the new role cannot see it, you are sent to that role's dashboard and a toast says why.

### Dynamic roles and permissions

Roles and permissions are data, not code. They live in the data store (`roles`, `permissions`), mirroring the API's `role`, `permission` and `role_permission` tables, and use the same contract (`types/rbac.ts` is identical to the backend's `src/contracts/rbac.ts`).

- **Super Admin** passes every permission check, including permissions created later. Its role cannot be edited or deleted.
- **Roles & permissions** (admin menu, needs `role:manage`) lists every role. _New role_ sets a name, key, data scope (own practice, assigned sessions, Diagone locations or everything) and ticks permissions grouped by module. Built-in roles can be edited but not deleted. A non-Super Admin can only grant permissions they hold.
- The **Permissions** tab adds custom `module:action` keys and can grant them to roles straight away.
- The authenticated user's role and permissions control route access. Role editing screens still use the local mock store until their management APIs are connected.
- Route guards (`lib/routes.ts` → `routeAllowed`) and `useAuth().can()` read the live role, so permission edits apply immediately.
- _Users → Add new_ has a **Portal access** field that assigns a role to the user.

## Screens

The layout, forms and fields follow the Topple mockup PDF (navy sidebar, blue primary actions, red tab underline), with Diagone's own rules wherever the two differ.

| Module               | Who sees it             | What it has                                                                                                                                                         |
| -------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard            | All                     | Role-specific KPIs, charts, upcoming appointments, revenue by practice (ops)                                                                                        |
| Schedule             | Ops, clinic, technician | Ops month/week/day with open and booked counts per location, create slot, bulk upload; clinic month list; technician week grid                                      |
| Orders               | All                     | Role-specific columns, status/location/date filters, attachment menu, order detail tabs (Appointment, Patient info, Order info, Insurance, Documents, Activity log) |
| New order            | Clinic, ops             | Full-screen 5-step wizard: patient, tests and ICD codes, location and time, uploads, review. Save as draft                                                          |
| Fax                  | Ops                     | Inbox and processed tabs, caller ID matching, tags, place order from a fax in a split-screen view                                                                   |
| Test result          | Technician              | Medical history questionnaire with signatures, per-test performed or declined with declination signature, PDF uploads, preview and submit                           |
| Diagnosis            | Doctor                  | 15-field diagnosis form beside the read-only test results, preview, confirm and finalize                                                                            |
| Practices            | Ops, clinic             | Practice list, practice detail (overview, contacts, roles, locations, documents, pricing), onboarding wizard, providers, patients, daily summary                    |
| Users                | Ops                     | Users, groups, role permission matrix, activity log                                                                                                                 |
| Invoice              | Ops                     | Generate, issue, void, mark settled offline, export CSV                                                                                                             |
| Tasks, Notifications | All                     | Order follow-ups and workflow notifications                                                                                                                         |

## Order workflow

1. **Clinic**: New order. Five steps cover the patient, tests, location (nearest in the same state), time (5 pooled 90-minute windows) and review.
2. **Operations**: Order detail, Insurance tab. Verify per test. The booking is held until the decision deadline and released if not confirmed. By default these are 2 and 1 business days before the visit; the company owner can change them on the Settings tab of Company profile.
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
app/                    Next.js entry and server-side auth route handlers
components/ui/          shadcn-style primitives (Radix + cva + tailwind-merge)
components/layout/      AppShell, Sidebar, TopBar, authenticated role, SessionTimer, RouteOutlet
components/shared/      StatusPill, MaskedField, Form fields, FileDrop, SignaturePad, Charts, EmptyState
features/<module>/      dashboard, schedule, orders, fax, testing, diagnosis, practices, users, invoice
context/                DataStore (actions + persistence), AuthContext, pathname Router
lib/                    rbac, routes registry, scheduling engine, selectors, dates
types/                  domain.ts, rbac.ts (strict interfaces)
mockData/               locations, tests, practices, staff, patients, orders, intake, billing, activity
lib/server/            Hosted API auth BFF and HttpOnly session cookies
```

- **Routing.** Path routes such as `/orders` and `/order-DG-24117` come from one route registry. Each route declares the permissions it needs, so the sidebar, the guards and deep links all agree.
- **RBAC.** Checks happen at three levels: route, record (practice, referring doctor, assigned technician) and field. PHI such as DOB, phone, member ID and address is masked. Click to reveal; every reveal is written to the audit log.
- **Secure UX.** There is a 15-minute idle timeout with a 2-minute warning and a lock screen, plus audit badges on sensitive views and a log of denied access attempts.
- **State.** One store holds every action. Each action clones the state, applies the change, notifies, writes an audit event and saves to localStorage. Loading skeletons, empty states, validation and toasts are included.
- **Scheduling.** A technician is eligible when they work at the location, have every required skill, are free and are not on leave. Window capacity is pooled and reduced by unassigned holds. Background bookings make capacity realistic.

## What is simulated

Authentication uses the hosted API through Next.js server routes. Training and messaging are deferred from the MVP. Operational records, fax/email delivery, payments and ModMed integration remain mocked. Uploads accept PDFs and keep only their metadata. Deliveries resolve on timers, and one seeded fax delivery fails on purpose.

The shadcn components are written by hand in `components/ui` following shadcn conventions (see `components.json`), so `npx shadcn add` works if you want more.
