import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, isPgError, PG_CHECK_VIOLATION, PG_FOREIGN_KEY_VIOLATION, PG_UNIQUE_VIOLATION } from '../utils/errors';

/**
 * Transforme toute erreur en réponse JSON cohérente :
 *   { "code": "SLOT_TAKEN", "message": "…", "details": … }
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json({ code: err.code, message: err.message, details: err.details });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Certaines informations sont invalides.',
      details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
    return;
  }

  // Filet de sécurité : règles garanties directement par PostgreSQL
  if (isPgError(err, PG_UNIQUE_VIOLATION)) {
    res.status(409).json({ code: 'CONFLICT', message: 'Cet élément existe déjà.' });
    return;
  }
  if (isPgError(err, PG_FOREIGN_KEY_VIOLATION)) {
    res.status(409).json({ code: 'IN_USE', message: 'Élément lié à d’autres données : action impossible.' });
    return;
  }
  if (isPgError(err, PG_CHECK_VIOLATION)) {
    res.status(400).json({ code: 'INVALID_DATA', message: 'Données incohérentes.' });
    return;
  }

  // Fichier ou corps de requête trop gros
  if (typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({ code: 'FILE_TOO_LARGE', message: 'Fichier trop volumineux (2 Mo maximum).' });
    return;
  }

  // Erreur JSON mal formée envoyée par le client
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ code: 'INVALID_JSON', message: 'Le corps de la requête n’est pas un JSON valide.' });
    return;
  }

  console.error(err);
  res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Une erreur inattendue est survenue.' });
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({ code: 'ROUTE_NOT_FOUND', message: `Route inconnue : ${req.method} ${req.path}` });
}
