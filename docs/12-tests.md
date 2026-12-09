# 12 – Tests

## Backend – 80 integration tests (Jest + Supertest, real PostgreSQL)
Run: `cd backend && npm test` (needs `backend/.env.test`, database name must contain "test";
the database is recreated from `database/schema.sql` + `seed.sql` before each run).

| File | What it proves |
|------|----------------|
| `catalogue.test.ts` | centres/specialties/doctors listing, filters, 404/400 handling |
| `creneaux.test.ts` | slot calculation: hours, 30-min cuts, booked slots removed, days off, absences (bounds included), past |
| `rendez-vous.test.ts` | booking rules, two simultaneous bookings → only one succeeds, patient busy, cancel & slot freed, access control |
| `auth.test.ts` | register (always PATIENT), duplicate e-mail, hashed password, login for 3 roles, same error for bad password/unknown e-mail |
| `medecin-space.test.ts` | doctor dashboard/agenda, status rules (after start / before start + reason), hours overlap, absences + cancel affected bookings |
| `admin.test.ts` | CRUD centres/specialties/doctors (account in one transaction), delete protection, pagination/filters, admin cancel |
| `dates.test.ts` | date helpers (leap years, month/year change, time zones) |

## Frontend – 19 tests (Vitest via `ng test`)
Run: `cd frontend && npx ng test --watch=false`

| File | What it proves |
|------|----------------|
| `booking-state.service.spec.ts` | booking steps: first missing step, changing a choice clears the later ones, reset |
| `auth.guard.spec.ts` | visitor → login with return page, right role passes, wrong role → own space, expired token ignored, booking step guard |
| `utils.spec.ts` | French date formatting, Conakry time zone, API error messages |
| `components.spec.ts` | status badge labels, step header progress (incl. accessibility attributes) |
| `app.spec.ts` | app boots |

## Continuous integration
`.github/workflows/ci.yml` runs on every push to `main`/`dev` and every pull request:
backend typecheck + tests on a PostgreSQL 16 service + build, then frontend tests + production build.

## Manual end-to-end checks
Every step was also checked in a real browser (Playwright, 390 px and 1366/1440 px) against the real API: full booking,
login mid-flow, cancel, absences, doctor actions, admin CRUD – no JavaScript errors.

## History
- 2026-12-09 – Step 7: frontend tests, date tests and CI added.
