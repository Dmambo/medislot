import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorCode, apiErrorMessage } from './api-error';
import { addDays, capitalize, formatDay, formatTime, localDate } from './dates';

describe('Dates (fuseau Africa/Conakry)', () => {
  it('ajoute des jours, y compris en changeant de mois et d’année', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('formate en français', () => {
    expect(formatDay('2026-12-10', { weekday: 'long', day: 'numeric', month: 'long' })).toBe('jeudi 10 décembre');
    expect(formatTime('2026-12-10T10:30:00.000Z')).toBe('10:30');
    expect(capitalize('jeudi')).toBe('Jeudi');
  });

  it('donne la date locale au format AAAA-MM-JJ', () => {
    expect(localDate(new Date('2026-12-10T23:30:00Z'))).toBe('2026-12-10');
  });
});

describe('Messages d’erreur de l’API', () => {
  it('reprend le message métier renvoyé par le serveur', () => {
    const err = new HttpErrorResponse({ status: 409, error: { code: 'SLOT_TAKEN', message: 'Ce créneau vient d’être réservé.' } });
    expect(apiErrorMessage(err)).toBe('Ce créneau vient d’être réservé.');
    expect(apiErrorCode(err)).toBe('SLOT_TAKEN');
  });

  it('explique une panne réseau', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('Impossible de joindre le serveur');
  });

  it('a un message par défaut', () => {
    expect(apiErrorMessage(new Error('x'))).toBe('Une erreur est survenue. Réessayez.');
    expect(apiErrorCode(new Error('x'))).toBeNull();
  });
});
