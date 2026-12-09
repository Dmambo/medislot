import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import type { Role } from '../models/models';
import { AuthService } from '../services/auth.service';
import { BookingStateService } from '../services/booking-state.service';

/** Page réservée à un rôle : sinon, redirection vers la connexion (ou l'accueil du rôle). */
export function roleGuard(role: Role): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/connexion'], { queryParams: { retour: state.url } });
    }
    const current = auth.role()!;
    return current === role ? true : router.parseUrl(auth.homeFor(current));
  };
}

/** Pages connexion / inscription : inutiles si déjà connecté. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? inject(Router).parseUrl(auth.homeFor(auth.role()!)) : true;
};

/** Étape de réservation : les étapes précédentes doivent être faites. */
export function bookingStepGuard(step: 'specialite' | 'medecin' | 'creneau' | 'confirmation'): CanActivateFn {
  const order = ['/reserver', '/reserver/specialite', '/reserver/medecin', '/reserver/creneau'];
  const target = { specialite: 1, medecin: 2, creneau: 3, confirmation: 4 }[step];
  return () => {
    const missing = inject(BookingStateService).firstMissingStep();
    if (missing === null) return true;
    return order.indexOf(missing) >= target ? true : inject(Router).parseUrl(missing);
  };
}
