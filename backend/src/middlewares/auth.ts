import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import type { AuthUser, Role } from '../types/auth';
import { AppError } from '../utils/errors';

/** Crée un jeton JWT pour un utilisateur (utilisé à la connexion). */
export function signToken(user: AuthUser): string {
  return jwt.sign({ role: user.role, medecinId: user.medecinId }, env.JWT_SECRET, {
    subject: String(user.id),
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/** Vérifie l'en-tête "Authorization: Bearer <jeton>" et remplit req.user. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Connectez-vous pour continuer.');
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload & { role: Role; medecinId: number | null };
    req.user = { id: Number(payload.sub), role: payload.role, medecinId: payload.medecinId ?? null };
    next();
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Session expirée ou invalide. Reconnectez-vous.');
  }
}

/** Autorise seulement certains rôles. À placer après requireAuth. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new AppError(403, 'FORBIDDEN', 'Vous n’avez pas accès à cette action.');
    }
    next();
  };
}
