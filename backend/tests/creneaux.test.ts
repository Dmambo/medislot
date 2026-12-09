import request from 'supertest';
import { createApp } from '../src/create-app';
import { pool } from '../src/lib/db';
import { addDays, todayLocal } from '../src/utils/dates';
import { DR_DIALLO, DR_SOW, DR_SYLLA, nextWeek } from './helpers';

const app = createApp();
afterAll(() => pool.end());

const slots = (medecinId: number, date: string) => request(app).get(`/api/medecins/${medecinId}/creneaux?date=${date}`);

describe('Calcul des créneaux libres', () => {
  it('découpe les horaires en créneaux de 30 min et retire ceux déjà réservés', async () => {
    // Lundi prochain : 08:00–12:00 (8) + 14:00–17:00 (6) = 14 créneaux, dont 08:30 et 14:00 déjà pris
    const res = await slots(DR_DIALLO, nextWeek(0)).expect(200);
    const heures = res.body.creneaux.map((c: { heure: string }) => c.heure);

    expect(res.body).toMatchObject({ travaille: true, absence: null, dureeMinutes: 30 });
    expect(heures).toHaveLength(12);
    expect(heures[0]).toBe('08:00');
    expect(heures).not.toContain('08:30');
    expect(heures).not.toContain('14:00');
    expect(heures).toContain('16:30'); // dernier créneau qui finit à 17:00
    expect(heures).not.toContain('17:00');
    expect(heures).not.toContain('12:00');
  });

  it('ne propose que le matin le mercredi', async () => {
    const res = await slots(DR_DIALLO, nextWeek(2)).expect(200);
    const heures = res.body.creneaux.map((c: { heure: string }) => c.heure);
    expect(heures).toEqual(['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30']);
  });

  it('ne propose rien un jour non travaillé', async () => {
    const res = await slots(DR_DIALLO, nextWeek(5)).expect(200); // samedi
    expect(res.body).toMatchObject({ travaille: false, creneaux: [] });
  });

  it('respecte les horaires propres à chaque médecin (Dr Sow travaille le samedi)', async () => {
    const res = await slots(DR_SOW, nextWeek(5)).expect(200);
    expect(res.body.travaille).toBe(true);
    expect(res.body.creneaux).toHaveLength(8);
  });

  it('ne propose rien pendant une absence et indique le motif', async () => {
    const res = await slots(DR_SYLLA, nextWeek(0)).expect(200);
    expect(res.body.creneaux).toEqual([]);
    expect(res.body.absence).toMatchObject({ motif: 'CONGES' });
  });

  it('bloque toute la période d’absence, bornes comprises', async () => {
    // Dr Diallo absent du lundi au jeudi dans deux semaines
    for (const offset of [7, 10]) {
      const res = await slots(DR_DIALLO, nextWeek(offset)).expect(200);
      expect(res.body.creneaux).toEqual([]);
      expect(res.body.absence).not.toBeNull();
    }
    const vendredi = await slots(DR_DIALLO, nextWeek(11)).expect(200);
    expect(vendredi.body.absence).toBeNull();
    expect(vendredi.body.creneaux.length).toBeGreaterThan(0);
  });

  it('ne propose aucun créneau dans le passé', async () => {
    const res = await slots(DR_DIALLO, addDays(todayLocal(), -7)).expect(200);
    expect(res.body.creneaux).toEqual([]);
  });

  it('refuse une date invalide et un médecin inconnu', async () => {
    await slots(DR_DIALLO, '2026-02-31').expect(400);
    await slots(DR_DIALLO, 'demain').expect(400);
    await slots(999, nextWeek(0)).expect(404);
  });
});
