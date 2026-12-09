# 05 – API endpoints

Base path: `/api`. JSON in and out.

## Auth (public)
- `POST /auth/register` – patient sign-up
- `POST /auth/login` – returns JWT
- `GET /auth/me` – current user

## Booking (public read, patient write)
- `GET /centres`
- `GET /centres/:id/specialites` – only specialties with doctors in that centre
- `GET /medecins?centreId=&specialiteId=`
- `GET /medecins/:id/creneaux?date=YYYY-MM-DD` – free slots (+ absence info if absent)
- `POST /rendez-vous` – book (patient)
- `GET /rendez-vous/mes-rendez-vous` – patient's list
- `PATCH /rendez-vous/:id/annuler` – patient cancels

## Doctor space (role MEDECIN, own data only)
- `GET /medecin/me/dashboard` – counts + next patient
- `GET /medecin/me/rendez-vous?from=&to=`
- `PATCH /medecin/me/rendez-vous/:id/statut` – TERMINE / ABSENT_PATIENT / ANNULE (+ reason)
- `GET | POST | PUT | DELETE /medecin/me/horaires`
- `GET | POST | DELETE /medecin/me/absences` – POST returns affected appointments

## Admin (role ADMIN)
- CRUD `/admin/centres`
- CRUD `/admin/specialites`
- CRUD `/admin/medecins` (create also creates the doctor's login)
- CRUD `/admin/medecins/:id/horaires`
- CRUD `/admin/medecins/:id/absences`
- `GET /admin/rendez-vous?centreId=&medecinId=&date=`
- `PATCH /admin/rendez-vous/:id/annuler`

## Errors
Consistent shape: `{ "message": "...", "code": "SLOT_TAKEN" }` with proper HTTP codes
(400 validation, 401 not logged in, 403 wrong role, 404 not found, 409 slot taken).

## History
- 2026-12-09 – Endpoints agreed, doctor routes added.

## Implemented in step 2 (backend-core)
| Method | Route | Access | Notes |
|--------|-------|--------|-------|
| GET | `/api/health` | public | server + database check |
| GET | `/api/centres` | public | with `nbMedecins`, `nbSpecialites` |
| GET | `/api/centres/:id` | public | |
| GET | `/api/centres/:id/specialites` | public | only specialties with a doctor in that centre, with `nbMedecins` |
| GET | `/api/specialites` | public | |
| GET | `/api/medecins?centreId=&specialiteId=` | public | each doctor has `absenceEnCours` and `prochainCreneau` |
| GET | `/api/medecins/:id` | public | |
| GET | `/api/medecins/:id/creneaux?date=AAAA-MM-JJ` | public | `{ travaille, absence, dureeMinutes, creneaux[{date, heure, debut, fin}] }` |
| POST | `/api/rendez-vous` | PATIENT | body `{ medecinId, debut (ISO), motif? }` → 201 |
| GET | `/api/rendez-vous/mes-rendez-vous` | PATIENT | newest first |
| PATCH | `/api/rendez-vous/:id/annuler` | PATIENT | body `{ motif? }` |

Error codes used: `VALIDATION_ERROR` (400), `SLOT_IN_PAST` (400), `TOO_FAR_AHEAD` (400),
`UNAUTHENTICATED` / `INVALID_TOKEN` (401), `FORBIDDEN` (403), `NOT_FOUND` (404),
`DOCTOR_ABSENT`, `SLOT_UNAVAILABLE`, `SLOT_TAKEN`, `PATIENT_BUSY`, `NOT_CANCELLABLE`, `ALREADY_STARTED` (409).
A patient asking for someone else's appointment gets 404 (we don't reveal it exists).

- 2026-12-09 – Step 2 endpoints implemented and covered by 32 integration tests.

## Implemented in step 5 (doctor-space) – role MEDECIN, own data only
The doctor's id always comes from the login token, never from the URL.

| Method | Route | Notes |
|--------|-------|-------|
| GET | `/api/medecin/me/dashboard` | today: stats, next patient, today's list, current / next absence |
| GET | `/api/medecin/me/rendez-vous?from=&to=` | default 7 days from today, max 62 days |
| PATCH | `/api/medecin/me/rendez-vous/:id/statut` | `{ statut: 'TERMINE' \| 'ABSENT_PATIENT' }` or `{ statut: 'ANNULE', motif }` |
| GET / POST | `/api/medecin/me/horaires` | `{ jourSemaine 1–7, heureDebut 'HH:MM', heureFin }` |
| PUT / DELETE | `/api/medecin/me/horaires/:id` | |
| GET / POST | `/api/medecin/me/absences` | POST returns `{ absence, rendezVousImpactes[] }` |
| POST | `/api/medecin/me/absences/:id/annuler-rendez-vous` | cancels every confirmed appointment in the period → `{ nbAnnules }` |
| DELETE | `/api/medecin/me/absences/:id` | not allowed once the absence is over (history) |

New error codes: `NOT_STARTED`, `ALREADY_CLOSED`, `HORAIRE_OVERLAP`, `INVALID_RANGE`, `RANGE_TOO_LONG`,
`ABSENCE_OVERLAP`, `ABSENCE_IN_PAST`, `ABSENCE_PAST`.

- 2026-12-09 – Implemented with 19 tests (62 in total).

## Implemented in step 6 (admin) – role ADMIN
| Method | Route | Notes |
|--------|-------|-------|
| GET | `/api/admin/dashboard` | today's total + per centre, doctors absent today (with bookings still to cancel), last 5 cancellations, totals |
| POST / PUT / DELETE | `/api/admin/centres(/:id)` | `{ nom, adresse, contact }`; delete refused while doctors are assigned (409 IN_USE) |
| POST / PUT / DELETE | `/api/admin/specialites(/:id)` | `{ nom }` unique; delete refused while doctors use it |
| GET | `/api/admin/medecins?centreId=&specialiteId=&q=` | with login account, upcoming bookings count, current absence |
| GET / PUT / DELETE | `/api/admin/medecins/:id` | delete refused if the doctor has any appointment history |
| POST | `/api/admin/medecins` | creates doctor + MEDECIN login account in one transaction; `horairesParDefaut` (Mon–Fri 08–12 / 14–17) |
| GET / POST / PUT / DELETE | `/api/admin/medecins/:id/horaires(/:hid)` | same rules as the doctor space |
| GET / POST / DELETE | `/api/admin/medecins/:id/absences(/:aid)` + `POST …/:aid/annuler-rendez-vous` | same rules, cancellations marked ADMIN |
| GET | `/api/admin/medecins/:id/rendez-vous` | next 30 days |
| GET | `/api/admin/rendez-vous?centreId=&medecinId=&statut=&from=&to=&q=&page=&pageSize=` | paginated `{ items, total, page, pageSize }` |
| PATCH | `/api/admin/rendez-vous/:id/annuler` | `{ motif }` required, future confirmed only |

New error codes: `NAME_TAKEN`, `IN_USE`, `EMAIL_TAKEN`.
- 2026-12-09 – Implemented with 15 tests (77 in total).
