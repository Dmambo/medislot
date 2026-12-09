# database/

| Fichier | Contenu |
|---------|---------|
| `schema.sql` | Création de toutes les tables, types, contraintes et index (PostgreSQL 14+). Relançable : il supprime puis recrée tout. |
| `seed.sql` | Données d'exemple : 4 centres, 5 spécialités, 10 médecins, horaires, absences, 13 comptes, 10 rendez-vous. Dates relatives au jour d'exécution. |

## Installer la base

1. Créer une base vide : `createdb medislot` (ou via pgAdmin / Neon).
2. Copier `backend/.env.example` en `backend/.env` et renseigner `DATABASE_URL`.
3. Depuis `backend/` :
   ```bash
   npm install
   npm run db:setup     # schema.sql puis seed.sql
   ```
   Ou avec psql : `psql "$DATABASE_URL" -f database/schema.sql -f database/seed.sql`

## Comptes de test (mot de passe : `MediSlot2026!`)

| Rôle | E-mail |
|------|--------|
| Admin | admin@medislot.test |
| Médecin (Cardiologie, Kaloum) | m.diallo@medislot.test |
| Médecin en congés | m.sylla@medislot.test |
| Patient | patient@medislot.test |
| Patient | alpha.bah@medislot.test |

Les 10 médecins ont un compte : initiale.nom@medislot.test (ex. i.sow@medislot.test).

## Règles garanties par la base
- Un créneau d'un médecin ne peut être réservé qu'une fois (index unique partiel, hors RDV annulés).
- Un patient ne peut pas avoir deux RDV actifs à la même heure.
- Un RDV annulé garde la trace de qui l'a annulé et quand.
- Horaires : fin après début ; absences : date de fin ≥ date de début.
- Un compte MEDECIN est obligatoirement lié à une fiche médecin.
- E-mail unique sans tenir compte des majuscules.
- Impossible de supprimer un centre ou une spécialité qui a encore des médecins.

> Les jours ouvrés, `seed.sql` ajoute aussi 5 rendez-vous le matin même (terminés si l'heure est passée),
> pour que les tableaux de bord médecin et admin ne soient pas vides pendant l'évaluation.
