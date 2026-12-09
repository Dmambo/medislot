# 01 – Tech stack

| Part | Decision | Why |
|------|----------|-----|
| Frontend | **Angular 22**, standalone components, zoneless, SCSS | Requested by the test; developer's preferred frontend |
| UI library | **None – custom components** | The custom mobile-first design (see 06) would fight a UI kit; the Angular CDK can still help for dialogs |
| Backend | **Node.js + Express + TypeScript** | Accepted by the test; same language (TypeScript) on both sides |
| Database | **PostgreSQL** | Test asks for an SQL creation script; free hosting available |
| DB access | **Plain SQL + `pg` (node-postgres)** | `database/schema.sql` is the single source of truth (the test asks for it); every rule is enforced by PostgreSQL itself and could be tested; no ORM engine to download |
| Auth | **JWT** + hashed passwords (bcrypt) | Simple, stateless, easy to document |
| Tests | **Jest + Supertest** (backend) | Focus on slot and booking rules |
| Font / icons | Bricolage Grotesque + Manrope, inline SVG icons | See 06-design-system.md |

## History
- 2026-12-09 – Stack agreed: Angular + Node.js/Express + PostgreSQL + Prisma.
- 2026-12-09 – Angular 22 app generated with the CLI; fonts changed with the new design (see 06).
- 2026-12-09 – Prisma replaced by plain SQL + pg: Prisma's engine could not be downloaded in the build environment, and a hand-written schema.sql is clearer for evaluators.
