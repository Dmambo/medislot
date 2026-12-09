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
