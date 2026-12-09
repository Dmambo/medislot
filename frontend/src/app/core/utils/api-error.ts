import { HttpErrorResponse } from '@angular/common/http';
import type { ApiErrorBody } from '../models/models';

/** Message lisible à partir d'une erreur HTTP. */
export function apiErrorMessage(err: unknown, fallback = 'Une erreur est survenue. Réessayez.'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Impossible de joindre le serveur. Vérifiez votre connexion.';
    const body = err.error as Partial<ApiErrorBody> | null;
    if (body?.message) return body.message;
  }
  return fallback;
}

/** Code d'erreur métier (SLOT_TAKEN, DOCTOR_ABSENT…) ou null. */
export function apiErrorCode(err: unknown): string | null {
  if (err instanceof HttpErrorResponse) {
    return (err.error as Partial<ApiErrorBody> | null)?.code ?? null;
  }
  return null;
}
