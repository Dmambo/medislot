import { attachDatabasePool } from '@vercel/functions';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import { env } from '../config/env';

/**
 * Pool de connexions PostgreSQL partagé par toute l'application.
 * En production, DATABASE_URL est l'URL "pooled" de Neon (hôte en -pooler).
 * Les scripts SQL (schéma) utilisent DATABASE_URL_UNPOOLED : voir scripts/run-sql.mjs.
 */
export const pool = new Pool({ connectionString: env.DATABASE_URL, max: 10, idleTimeoutMillis: 5_000 });

// Sur Vercel (Fluid compute) : laisse la fonction fermer proprement les connexions inactives.
if (process.env.VERCEL) attachDatabasePool(pool);

/** Exécute une requête paramétrée ($1, $2…) et renvoie les lignes. */
export async function query<T extends QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await pool.query<T>(text, params);
  return result.rows;
}

/** Exécute une requête et renvoie la première ligne (ou null). */
export async function queryOne<T extends QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/**
 * Exécute plusieurs requêtes dans une transaction.
 * Tout est annulé (ROLLBACK) si une erreur survient.
 */
export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
