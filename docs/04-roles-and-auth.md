# 04 – Roles and authentication

## Roles
| Role | Can do |
|------|--------|
| **PATIENT** | Register, log in, book, see and cancel own appointments |
| **MEDECIN** | Dashboard, agenda, change appointment status, manage own working hours and absences |
| **ADMIN** | Manage centres, specialties, doctors (and their login accounts), hours, absences, all appointments |

## How it works
- Login with email + password → backend returns a **JWT** containing user id and role.
- Passwords hashed with **bcrypt**.
- Backend middleware checks the token and the role on every protected route.
- Doctor accounts are created by the admin when adding a doctor (linked by `medecin_id`).
- Patients can self-register.
- Angular route guards hide screens by role (backend still enforces everything).

## Test users (to list in the README)
- 1 admin, 2–3 doctors, 1–2 patients. Credentials defined in the seed data.

## History
- 2026-12-09 – Three roles agreed (doctor space added).

## Implemented in step 3 (auth)
| Method | Route | Access | Returns |
|--------|-------|--------|---------|
| POST | `/api/auth/register` | public | `{ token, user }` – always creates a PATIENT (a `role` sent by the client is ignored) |
| POST | `/api/auth/login` | public | `{ token, user }` for patient, doctor or admin |
| GET | `/api/auth/me` | logged in | profile; doctors also get `medecin { id, nom, specialite, centre }` |

- Passwords: bcrypt (10 rounds), 8 to 72 characters; never returned by the API.
- E-mails stored in lower case; login is case-insensitive.
- Wrong password and unknown e-mail give the same 401 message (`INVALID_CREDENTIALS`) so nobody can test which e-mails exist.
- Token: JWT signed with `JWT_SECRET`, contains user id, role and medecinId; valid `JWT_EXPIRES_IN` (7 days).
- Route protection: `requireAuth` then `requireRole('PATIENT' | 'MEDECIN' | 'ADMIN')`.
- 2026-12-09 – Implemented with 11 tests (43 in total).
