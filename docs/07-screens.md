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
