// Exécute un ou plusieurs fichiers SQL sur la base DATABASE_URL.
// Usage : node --env-file=.env scripts/run-sql.mjs ../database/schema.sql ../database/seed.sql
// Avec Neon, on utilise la connexion DIRECTE (DATABASE_URL_UNPOOLED) pour les scripts de schéma,
// et la connexion "pooled" (DATABASE_URL) pour l'application.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

const files = process.argv.slice(2);
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!url) {
  console.error('✗ DATABASE_URL manquant. Copiez backend/.env.example vers backend/.env et remplissez-le.');
  process.exit(1);
}
if (files.length === 0) {
  console.error('✗ Indiquez au moins un fichier SQL.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });

try {
  await client.connect();
  for (const file of files) {
    const sql = await readFile(file, 'utf8');
    await client.query(sql);
    console.log(`✓ ${path.basename(file)} exécuté`);
  }
} catch (err) {
  console.error(`✗ Erreur : ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
