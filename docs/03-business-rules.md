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
