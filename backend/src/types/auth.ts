export type Role = 'PATIENT' | 'MEDECIN' | 'ADMIN';

/** Ce que contient le jeton JWT, et ce que l'on retrouve dans req.user. */
export interface AuthUser {
  id: number;
  role: Role;
  medecinId: number | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
