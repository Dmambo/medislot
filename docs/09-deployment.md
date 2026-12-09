# 09 – Deployment

## Decision
| Part | Host | Notes |
|------|------|-------|
| Database | **Neon Postgres** (project `proud-morning-47347060`, branch `production`, region aws-us-east-2) | declared in `neon.ts`, provisioned with `neon deploy` |
| File storage | **Neon Object Storage**, private bucket `uploads` | doctor photos |
| API (Express) | **Vercel**, project `medislot-api` (address https://medislot-api-seven.vercel.app), Root Directory `backend` | zero-config Express: `backend/src/index.ts` default-exports the app; runs as one Vercel Function (Fluid compute); region `cle1` (Cleveland, next to Neon us-east-2) |
| Frontend (Angular) | **Vercel**, project `medislot`, Root Directory `frontend` | static build `dist/frontend/browser`; `/api/*` is rewritten to the API project (same origin, no CORS issue); SPA fallback to `index.html` |

Why: one platform for both parts (simple to explain and to share), Git-based deploys and previews, Neon branches with the database.

## Neon wiring
- `DATABASE_URL` (pooled, `-pooler` host) → the API's `pg` Pool. On Vercel, `attachDatabasePool(pool)` from `@vercel/functions` closes idle connections cleanly (Neon's recommendation for node-postgres on Vercel Fluid compute).
- `DATABASE_URL_UNPOOLED` (direct) → SQL scripts (`scripts/run-sql.mjs` prefers it): schema changes must not go through the pooler.
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION` → AWS S3 SDK with `forcePathStyle: true` (`backend/src/lib/storage.ts`). Bucket name: `STORAGE_BUCKET` (default `uploads`).
- Photos: `PUT /api/admin/medecins/:id/photo` (raw JPEG/PNG/WebP, 2 MB max) stores `medecins/<id>/<uuid>.<ext>`, key saved in `medecins.photo_key`;
  `GET /api/medecins/:id/photo` redirects to a 1-hour signed URL (bucket stays private). New key on every upload → no stale cache.
- Locally, Neon writes the values into `D:\medi-slot\.env.local` (git-ignored). Never commit it.

## Commands (from `backend/`)
| Command | What it does |
|---------|--------------|
| `npm run db:setup:neon` | loads `database/schema.sql` + `seed.sql` into Neon (direct connection) |
| `npm run verify:neon` | checks Postgres (pooled + direct) and the bucket (upload, read, signed link, delete) |
| `npm run dev:neon` | runs the API locally against Neon (`backend/.env` must contain `JWT_SECRET`) |

## Vercel environment variables (API project)
`DATABASE_URL`, `JWT_SECRET` (long random string), `JWT_EXPIRES_IN=7d`, `APP_TIMEZONE=Africa/Conakry`,
`CORS_ORIGIN=https://<frontend>.vercel.app`, `STORAGE_BUCKET=uploads`,
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION` (must be set explicitly on Vercel).
`TZ` is reserved by Vercel, which is why the app uses `APP_TIMEZONE`.

The frontend project needs no variables; if the API project gets a different name than `medislot-api`,
update the URL in `frontend/vercel.json`.

## History
- 2026-12-09 – Hosting planned (Vercel / Render / Neon).
- 2026-12-09 – Neon linked and deployed (Postgres + Object Storage). Deployment target changed to Vercel for both API and frontend.
