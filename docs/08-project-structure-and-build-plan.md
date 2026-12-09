# 08 – Project structure and build plan

## Repo layout (created 2026-12-09)
```
medi-slot/
├── README.md               final README (French) written at step 8
├── .gitignore  .editorconfig
├── docs/                   decision files (this folder)
├── database/
│   ├── schema.sql          table creation (hand-written, source of truth)
│   └── seed.sql            sample data + test users
├── backend/                Node.js + Express + TypeScript + pg
│   ├── package.json  tsconfig.json  .env.example
│   ├── scripts/run-sql.mjs   runs database/*.sql (npm run db:setup)
│   ├── src/
│   │   ├── config/         env variables, constants (slot length = 30 min)
│   │   ├── lib/            PostgreSQL pool (pg)
│   │   ├── middlewares/    auth (JWT), roles, validation, error handler
│   │   ├── utils/          dates, errors
│   │   └── modules/        one folder per feature: *.routes.ts (HTTP + validation) and *.service.ts (rules + SQL)
│   │       ├── auth  centres  specialites  medecins  horaires  absences
│   │       ├── rendez-vous  creneaux (free-slot calculation)
│   │       └── medecin-space (/medecin/me/*)  admin (/admin/*)
│   └── tests/              Jest + Supertest
└── frontend/               Angular 22 (generated with Angular CLI, routing, SCSS, zoneless)
    └── src/
        ├── environments/   API URL (dev / prod)
        ├── styles/_tokens.scss   design tokens (see 06)
        └── app/
            ├── core/       models, services (API, auth), guards, interceptors
            ├── shared/     status-badge, step-header, tab-bar, sidebar, empty-state, pipes
            ├── layouts/    public, patient (top bar / bottom tabs), pro (sidebar / bottom tabs)
            └── features/
                ├── public/   home, login, register
                ├── booking/  centre → specialite → medecin → creneau → confirmation
                ├── patient/  mes-rendez-vous
                ├── medecin/  dashboard, agenda, horaires, absences
                └── admin/    dashboard, centres, specialites, medecins, medecin-detail, rendez-vous
```
Empty folders hold a `.gitkeep` until real files are added. Dependencies are not installed yet
(`npm install` in `backend/` and `frontend/` at build time).

## Build order
| Step | Work | Estimate |
|------|------|----------|
| 1 | Database schema + seed data (incl. doctor test accounts) | 1h |
| 2 | Backend core: read endpoints, slot calculation, booking, cancelling | 2h |
| 3 | Auth with 3 roles | 45 min |
| 4 | Frontend: tokens, layouts, patient booking flow, "Mes RDV" (mobile first) | 2h |
| 5 | Doctor space | 1h30 |
| 6 | Admin screens | 1h |
| 7 | Tests (slots, absences, double booking, permissions) | 30 min |
| 8 | Deployment + README | 45 min |

**If time runs short:** simplify the admin screens first.

## History
- 2026-12-09 – Structure and order agreed.
- 2026-12-09 – Folder structure created in D:\medi-slot; Angular app generated with the CLI.
- 2026-12-09 – Step 2 done: modules use 2 files (routes + service); validation with zod; tests run on a separate database (`backend/.env.test`, name must contain "test").
