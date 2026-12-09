// Vérifie la connexion aux services Neon déclarés dans neon.ts :
//  1. Postgres (connexion "pooled" de l'application + connexion directe des scripts)
//  2. Object Storage (bucket "uploads") : envoi, lecture, lien signé, suppression
// Usage (depuis backend/) : npm run verify:neon   — lit ../.env.local écrit par `neon deploy`
import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import pg from 'pg';

const ok = (msg) => console.log(`✓ ${msg}`);
const fail = (msg, err) => {
  console.error(`✗ ${msg} : ${err?.message ?? err}`);
  process.exitCode = 1;
};
const host = (url) => (url ? new URL(url).hostname.replace(/^ep-[^.]+/, 'ep-…') : '(absent)');

// ---------- 1. Postgres ----------
for (const [label, url] of [
  ['Postgres pooled (application)', process.env.DATABASE_URL],
  ['Postgres direct (scripts SQL)', process.env.DATABASE_URL_UNPOOLED],
]) {
  if (!url) {
    fail(label, 'variable absente de .env.local');
    continue;
  }
  const client = new pg.Client({ connectionString: url });
  try {
    await client.connect();
    const { rows } = await client.query(
      `SELECT current_database() AS db,
              (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public')::int AS tables,
              to_regclass('public.rendez_vous') IS NOT NULL AS schema_ok`,
    );
    const r = rows[0];
    let detail = `${host(url)} · base ${r.db} · ${r.tables} tables`;
    if (r.schema_ok) {
      const c = await client.query(
        'SELECT (SELECT COUNT(*) FROM centres)::int AS centres, (SELECT COUNT(*) FROM medecins)::int AS medecins, (SELECT COUNT(*) FROM rendez_vous)::int AS rdv',
      );
      detail += ` · ${c.rows[0].centres} centres, ${c.rows[0].medecins} médecins, ${c.rows[0].rdv} rendez-vous`;
    } else {
      detail += ' · schéma pas encore chargé (npm run db:setup:neon)';
    }
    ok(`${label} — ${detail}`);
  } catch (err) {
    fail(label, err);
  } finally {
    await client.end().catch(() => {});
  }
}

// ---------- 2. Object Storage ----------
const bucket = process.env.STORAGE_BUCKET ?? 'uploads';
if (!process.env.AWS_ENDPOINT_URL_S3) {
  fail('Object Storage', 'AWS_ENDPOINT_URL_S3 absent de .env.local');
} else {
  const s3 = new S3Client({ forcePathStyle: true });
  const key = `verify/${randomUUID()}.txt`;
  const body = `MediSlot ${new Date().toISOString()}`;
  try {
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: 'text/plain' }));
    ok(`Object Storage — envoi de ${bucket}/${key}`);
    const got = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const text = await got.Body.transformToString();
    if (text !== body) throw new Error('contenu relu différent');
    ok('Object Storage — relecture identique');
    const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 60 });
    const res = await fetch(url);
    if (res.status !== 200 || (await res.text()) !== body) throw new Error(`lien signé : HTTP ${res.status}`);
    ok('Object Storage — lien signé (comme pour les photos) : HTTP 200');
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    ok('Object Storage — suppression');
  } catch (err) {
    fail('Object Storage', err);
  }
}

console.log(process.exitCode ? '\nCertaines vérifications ont échoué.' : '\nTous les services Neon répondent.');
