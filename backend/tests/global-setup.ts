/**
 * Avant tous les tests : recrée la base de test avec database/schema.sql + seed.sql.
 * Sécurité : refuse de tourner si le nom de la base ne contient pas "test".
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

export default async function globalSetup(): Promise<void> {
  const envFile = path.join(__dirname, '..', '.env.test');
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL manquant : créez backend/.env.test (voir .env.test.example).');
  if (!/test/i.test(new URL(url).pathname)) {
    throw new Error(`Par sécurité, la base de test doit contenir "test" dans son nom (reçu : ${new URL(url).pathname}).`);
  }

  const dbDir = path.join(__dirname, '..', '..', 'database');
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('SET client_min_messages TO WARNING');
    await client.query(readFileSync(path.join(dbDir, 'schema.sql'), 'utf8'));
    await client.query(readFileSync(path.join(dbDir, 'seed.sql'), 'utf8'));
  } finally {
    await client.end();
  }
}
