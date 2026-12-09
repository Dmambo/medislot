# 07 – Screens and layouts

UI language: **French** (the test is in French).

## Layouts
- **Patient / public:** top navigation bar – `MediSlot | Prendre RDV | Mes RDV | Profil`.
- **Doctor & admin:** left sidebar + page title + content. Sidebar becomes a hamburger menu on mobile.

## Public
- **Accueil:** headline "Réservez votre consultation en quelques clics", button
  "Prendre rendez-vous", login link.
- **Connexion / Inscription.**

## Patient
- **Booking stepper:** ① Centre → ② Spécialité → ③ Médecin → ④ Créneau → ⑤ Confirmation
  - Steps 1–3: clickable cards in a grid (centre shows address + contact).
  - Step 4: date picker + available slot buttons. Taken slots hidden. If the doctor is
    absent: orange message with the reason.
  - Step 5: summary card, optional reason field, confirm button.
  - Login asked at step 5 if not logged in.
- **Mes rendez-vous:** cards split into "À venir" and "Passés"; cancel button with a
  confirmation dialog on upcoming ones.

## Doctor
- **Tableau de bord:** 3 stat cards (today / this week / next patient) + today's list.
- **Agenda:** appointments grouped by day, status badge, quick actions
  (✓ Terminé, ✗ Patient absent, Annuler).
- **Mes horaires:** weekly table of working ranges, add/edit/delete.
- **Mes absences:** date range + reason form; after saving, orange box listing affected appointments.

## Admin
- One simple table per entity (Centres, Spécialités, Médecins, Rendez-vous) with search,
  "+ Ajouter", edit/delete. Forms in dialogs.
- Doctor detail: tabs for working hours and absences.
- Rendez-vous: filters by centre, doctor, date.

## Responsive rules
- Card grids: 3 columns → 1 on mobile.
- Stepper becomes vertical.
- Tables become cards on small screens.
- Slot buttons large enough to tap.

## History
- 2026-12-09 – Screens and layouts agreed.

## Implemented in step 4 (frontend-booking)
Angular 22, standalone components, signals, `httpResource` for reads, lazy-loaded routes, mobile first.

| Route | Screen | Access |
|-------|--------|--------|
| `/` | Accueil: quick search (centre → specialty), next appointment (patient), specialty tiles | all |
| `/connexion`, `/inscription` | Login (with one-click test accounts) / sign-up | visitors |
| `/reserver` | ① Centre (search box) | all |
| `/reserver/specialite` | ② Specialty (only those present in the centre) | needs step 1 |
| `/reserver/medecin` | ③ Doctor with next free slot / absence badge | needs step 2 |
| `/reserver/creneau` | ④ 21-day strip + morning / afternoon slots, absence & day-off messages | needs step 3 |
| `/reserver/confirmation` | ⑤ Ticket recap + reason → login if needed → confirmed | needs step 4 |
| `/mes-rendez-vous` | Upcoming / past tabs, cancel with confirmation dialog | PATIENT |
| `/medecin`, `/admin` | Placeholders until steps 5 and 6 | MEDECIN / ADMIN |

- Booking choices are kept in sessionStorage, so logging in mid-booking keeps them.
- A guard sends the user back to the first step that is not done yet.
- Session (JWT) in localStorage; an expired token logs out and returns to the login page.
- Verified in a real browser (Playwright, 390 px and 1366 px): full booking, login mid-flow, cancel, absence message — no JS errors.
- 2026-12-09 – Patient side implemented.

## Implemented in step 5 (doctor space)
Layout: left sidebar on desktop, bottom tabs on mobile (shared with the admin space).

| Route | Screen |
|-------|--------|
| `/medecin` | Today: blue "next patient" card, 3 stats, timeline of the day with actions, absence banner, absence shortcut |
| `/medecin/agenda` | Week navigation, status filters, appointments grouped by day, actions |
| `/medecin/horaires` | Weekly schedule (ranges removable), add-range form, hours per week |
| `/medecin/absences` | Declare form (dates, reason chips, comment), affected bookings box with "cancel all", current/upcoming and past lists |

Shared component `ms-rdv-item`: one appointment with its actions (Terminé / Patient absent after start, Annuler with required reason before).
- 2026-12-09 – Verified in a real browser on mobile and desktop, no JS errors.

## Implemented in step 6 (admin space)
| Route | Screen |
|-------|--------|
| `/admin` | Overview: dark card with today's total and a bar per centre, 4 totals, doctors absent today (one-click cancel of their bookings), quick add, last cancellations |
| `/admin/centres` | Cards with address/contact/counts, add/edit/delete dialogs (`?nouveau=1` opens the form) |
| `/admin/specialites` | Inline add, rename, delete (disabled while doctors use it) |
| `/admin/medecins` | Search + centre/specialty filters, cards, "new doctor" dialog (login account + default hours) |
| `/admin/medecins/:id` | Profile card, edit/delete, tabs: Horaires / Absences (same screens as the doctor space, reused) / Prochains RDV |
| `/admin/rendez-vous` | Filters (patient, centre, doctor, status, dates), table on desktop / cards on mobile, pagination, cancel with reason |
- 2026-12-09 – Verified in a real browser (390 px and 1440 px), no JS errors.
