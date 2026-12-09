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
