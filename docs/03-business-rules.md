# 03 – Business rules

## A slot is bookable only if ALL are true
1. It is inside the doctor's working hours for that weekday.
2. The doctor has **no absence** covering that date (maladie, congés or autre).
3. It is **not already booked** (any status except `ANNULE`). Enforced in code AND by the
   partial unique index, so two simultaneous clicks cannot both succeed.
4. It is **in the future**.

## How free slots are computed (for one doctor, one date)
1. Take the doctor's working-hour ranges for that weekday.
2. Cut them into 30-minute slots.
3. If the date is inside an absence → return no slots + the absence reason
   (so the UI can say "Dr X est en congé ce jour").
4. Remove slots already booked.
5. Remove slots in the past.

## Booking flow filters
- Choosing a centre → only specialties that have at least one doctor in that centre.
- Choosing a specialty → only doctors of that specialty in that centre.

## Cancelling
- Cancelling never deletes: status becomes `ANNULE`, with `annule_par` and optional reason.
- The slot becomes free again.
- Patient: can cancel only their own **upcoming** appointments.
- Doctor: can cancel their own upcoming appointments (reason required).
- Admin: can cancel any upcoming appointment.

## Doctor actions
- `TERMINE` or `ABSENT_PATIENT` can only be set once the appointment time has passed.
- A doctor only sees and edits **their own** appointments, hours and absences
  (checked in the backend on every request).

## Absences vs existing bookings
- Adding an absence that overlaps booked appointments is allowed, but the API returns the
  list of affected appointments so the doctor/admin can cancel them.
- Patients see cancelled appointments in "Mes rendez-vous".

## History
- 2026-12-09 – Rules agreed, including doctor actions.

## Implementation (step 2)
- Free slots are computed in ONE SQL query (`backend/src/modules/creneaux/creneaux.service.ts`), in the centres' timezone.
- Booking runs in a transaction: absence check → slot must be in the free list → insert.
  If two people book the same slot at the same time, the database's unique index rejects the second (tested).
- A booking must start exactly on a free slot (e.g. 09:10 is refused), at most 90 days ahead.
- 2026-12-09 – Rules 1–4, booking and patient cancelling implemented and tested.

## Doctor rules (step 5)
- TERMINE / ABSENT_PATIENT only from the appointment's start time; only once (then 409 ALREADY_CLOSED).
- A doctor cancels only before the appointment, with a reason of at least 3 characters (the patient sees it).
- Working hours: end after start, no overlapping ranges on the same day. Changing hours never touches existing bookings.
- Absences: cannot overlap another absence, cannot be fully in the past; slots disappear immediately.
  Existing bookings are NOT cancelled automatically: the doctor sees the list and cancels them in one click
  (reason saved as "Absence du médecin (maladie|congés|absence)").
- Deleting a current/future absence makes the slots bookable again; past absences stay as history.
- 2026-12-09 – Implemented and tested.
