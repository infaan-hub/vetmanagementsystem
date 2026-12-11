# Vet Management System

Full-stack **Next.js 15** (App Router, TypeScript) application deployed on **Vercel**,
using the same **Neon Postgres** database as the previous Django deployment.
The Django backend and the separate Vite/React frontend have been removed —
pages, styles, API shapes and the permission architecture are preserved.

## Structure

```
src/
 ├── app/                  # App Router pages (same URLs as the old React Router app)
 │   ├── page.tsx          # / -> /home
 │   ├── home/, login/, register/, logout/
 │   ├── doctor/login/, doctor/register/, doctor/ (-> /doctor-dashboard)
 │   ├── doctor-dashboard/, customer-dashboard/
 │   ├── patients/, appointments/, receipts/, allergies/, visits/, vitals/
 │   ├── medical-notes/, medications/, documents/, treatments/, clients/
 │   ├── overview/         # doctor/customer dispatch, as before
 │   └── api/              # Route Handlers (same /api/* paths as Django)
 │       ├── clients, patients, appointments, receipts
 │       ├── allergies, visits, vitals, medical-notes, medications,
 │       │   documents, treatments, communications
 │       ├── register, client/register, login, doctor/register, doctor/login
 │       ├── token, token/refresh, auth/refresh
 │       └── dashboard, overview_customer
 ├── legacy-pages/         # Every original .jsx page converted to .tsx
 │                         # (styles byte-for-byte unchanged; only router
 │                         #  imports navigate->next/navigation etc. changed)
 ├── components/           # Navbar, Sidebar, cards, PrivateRoute, ...
 ├── lib/                  # api.ts (axios, unchanged), auth.ts (JWT),
 │                         # password.ts, resources.ts (REST + permissions),
 │                         # prisma.ts, http.ts
 ├── utils/                # auth.ts, patientReportPdf.ts (PDF report)
 └── styles/               # crudThemeStyles.ts (unchanged)
prisma/
 ├── schema.prisma         # Same entities/relations as the Django models,
 │                         # snake_case tables (users, patients, visits, ...)
 └── migrations/           # 20261208000000_init_nextjs_schema
public/                    # vite.svg favicon (kept from the old frontend)
```

## Architecture & permissions

Roles are unchanged: **doctor** = staff user, **customer** = pet owner.
Tokens are JWTs (60-min access / 1-day refresh) in `localStorage`, exactly as before.
Passwords migrated from Django (PBKDF2) are verified and transparently upgraded to bcrypt on login.

| Area | Doctor | Customer |
|---|---|---|
| Visits, Allergies, Vitals, Medical Notes, Medications, Documents, Treatments, Communications | Full CRUD | Read own |
| Patients, Appointments | Read all | Full CRUD (own) |
| Receipts | Full CRUD | Read own |
| Clients, Dashboard, Overview | All / own profile | Own only |

Documents and patient photos are stored in Postgres (base64) instead of the
server filesystem, so everything works on Vercel serverless functions.
Existing Neon data (users, clients, patient, receipt) was migrated with IDs and
password hashes preserved; the old Django tables were dropped after verification.

## Local development

```bash
cp .env.example .env        # fill DATABASE_URL / DIRECT_URL / AUTH_SECRET (Neon)
npm install
npx prisma migrate deploy   # applies the schema to Neon
npm run dev                 # http://localhost:3000
```

Scripts: `npm run dev`, `npm run build`, `npm run typecheck`, `npm run lint`, `npm run test:smoke`, `npm run start`.

## Deployment (Vercel only — Render removed)

Target project: **veterinarymanagementsystem** (https://veterinarymanagementsystem.vercel.app/)

1. Set the project **Root Directory** to `./` (repo root — the Next.js app lives there now).
2. Environment variables (Production):
   - `DATABASE_URL` — Neon pooled connection string (`?sslmode=require`)
   - `DIRECT_URL` — same Neon connection string
   - `AUTH_SECRET` — long random secret (`openssl rand -hex 48`)
   - `NEXT_PUBLIC_BACKEND_URL` — leave empty (same-origin API)
3. Deploy (push to `main` once the GitHub repo is connected, or `vercel deploy --prod`).
   The Vercel build command runs `prisma migrate deploy` before `npm run build`, so new migrations apply automatically on deploy.

`vercel.json` pins API functions to `iad1` (beside Neon `us-east-1`).

## Testing

Browser/API smoke tests live in `tests/` (`patient_process_test.mjs`,
`visit_process_test.mjs`, `auth_smoke.mjs`, `cleanup.mjs`). They create
`smoketest_*` users in the database pointed to by `.env` — use a Neon
branch/test database, not production, for local runs:

```bash
npm run build
PASSWORD_RESET_RETURN_TOKEN=true npm run start -- -p 3100   # terminal 1
npm run test:smoke                                          # terminal 2
```

GitHub Actions (`.github/workflows/ci.yml`) runs typecheck + lint + build on
every push/PR. The e2e job additionally runs the smoke suite when the repo
variables/secrets `ENABLE_E2E=true`, `DATABASE_URL`, and `AUTH_SECRET` are set.

## Auth & passwords

- Sessions use httpOnly cookies (`access_token` 60m / `refresh_token` 1d);
  refresh tokens rotate on every use, are stored hashed server-side, and are
  revoked on logout, password change, and reuse detection.
- Doctor accounts can only be created by an administrator
  (`POST /api/doctor/register/` requires a superuser token).
- Forgot password: `POST /api/password/reset-request/` creates a single-use
  30-minute token (generic response, no account enumeration). The raw token is
  returned only to an authenticated admin session or when
  `PASSWORD_RESET_RETURN_TOKEN=true` — email delivery is not configured, so in
  production an admin generates the token for the user. Logged-in users can
  change password at `/change-password` and edit their profile at `/profile`.

## Notes on fixes vs. the Django version

- `/api/communications/` and `/api/overview_customer/` were broken in Django
  (invalid serializer fields / undefined serializer); both now work with the
  correct model fields.
- Receipt creation matches the doctor-only Receipts UI (Django's permission
  class made doctor writes impossible).
- Vitals accept the UI's field aliases (`respiratory_rate`, `weight_kg`,
  patient-only entries attach to the latest visit) instead of silently dropping them.
- The committed Django `SECRET_KEY` / JWT in `api.http` are gone with the backend.
  **The old Neon password was committed in git history — rotate it in the Neon
  console and update `DATABASE_URL`.**
