/**
 * Erreur "métier" renvoyée au client avec un code HTTP et un code lisible.
 * Exemple : throw new AppError(409, 'SLOT_TAKEN', 'Ce créneau vient d’être réservé.')
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what: string) => new AppError(404, 'NOT_FOUND', `${what} introuvable.`);

/** Codes d'erreur PostgreSQL utiles. */
export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';
export const PG_CHECK_VIOLATION = '23514';

export function isPgError(err: unknown, code: string): err is { code: string; constraint?: string } {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === code;
}
