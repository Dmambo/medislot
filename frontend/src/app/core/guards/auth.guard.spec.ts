import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router, UrlTree, type ActivatedRouteSnapshot, type RouterStateSnapshot } from '@angular/router';
import type { Centre } from '../models/models';
import { AuthService } from '../services/auth.service';
import { BookingStateService } from '../services/booking-state.service';
import { bookingStepGuard, roleGuard } from './auth.guard';

const route = {} as ActivatedRouteSnapshot;
const state = (url: string) => ({ url }) as RouterStateSnapshot;
const run = (guard: ReturnType<typeof roleGuard>, url = '/x') =>
  TestBed.runInInjectionContext(() => guard(route, state(url)));

/** Faux jeton JWT (seul le contenu est lu côté navigateur). */
function fakeSession(role: 'PATIENT' | 'MEDECIN' | 'ADMIN') {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }));
  return { token: `x.${payload}.y`, user: { id: 1, email: 'a@b.c', nom: 'Test', telephone: null, role, medecin: null } };
}

describe('Gardes de route', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  function setup(role?: 'PATIENT' | 'MEDECIN' | 'ADMIN') {
    if (role) localStorage.setItem('medislot.session', JSON.stringify(fakeSession(role)));
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
    return TestBed.inject(Router);
  }

  it('envoie un visiteur vers la connexion en gardant la page demandée', () => {
    const router = setup();
    const result = run(roleGuard('PATIENT'), '/mes-rendez-vous') as UrlTree;
    expect(router.serializeUrl(result)).toBe('/connexion?retour=%2Fmes-rendez-vous');
  });

  it('laisse passer le bon rôle', () => {
    setup('PATIENT');
    expect(run(roleGuard('PATIENT'))).toBe(true);
  });

  it('renvoie un médecin vers son espace s’il ouvre une page admin', () => {
    const router = setup('MEDECIN');
    const result = run(roleGuard('ADMIN')) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/medecin');
  });

  it('ignore une session dont le jeton a expiré', () => {
    const expired = fakeSession('PATIENT');
    expired.token = `x.${btoa(JSON.stringify({ exp: 1 }))}.y`;
    localStorage.setItem('medislot.session', JSON.stringify(expired));
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
    expect(TestBed.inject(AuthService).isLoggedIn()).toBe(false);
  });

  it('renvoie à la première étape de réservation manquante', () => {
    const router = setup();
    const result = run(bookingStepGuard('creneau')) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/reserver');

    const centre: Centre = { id: 1, nom: 'C', adresse: 'A', contact: 'T', nbMedecins: 1, nbSpecialites: 1 };
    TestBed.inject(BookingStateService).setCentre(centre);
    const next = run(bookingStepGuard('creneau')) as UrlTree;
    expect(router.serializeUrl(next)).toBe('/reserver/specialite');
  });
});
