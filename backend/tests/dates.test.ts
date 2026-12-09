import { addDays, isValidDateString, toLocalDateString } from '../src/utils/dates';

describe('Outils de dates', () => {
  it('reconnaît les vraies dates AAAA-MM-JJ', () => {
    expect(isValidDateString('2026-12-10')).toBe(true);
    expect(isValidDateString('2028-02-29')).toBe(true); // année bissextile
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('10/12/2026')).toBe(false);
  });

  it('ajoute des jours en changeant de mois et d’année', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('donne la date locale d’un instant selon le fuseau', () => {
    const instant = new Date('2026-12-10T23:30:00Z');
    expect(toLocalDateString(instant, 'Africa/Conakry')).toBe('2026-12-10');
    expect(toLocalDateString(instant, 'Africa/Lagos')).toBe('2026-12-11'); // UTC+1
  });
});
