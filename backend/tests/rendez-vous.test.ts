import request from 'supertest';
import { createApp } from '../src/create-app';
import { pool } from '../src/lib/db';
import { at, DR_CONDE, DR_DIALLO, DR_SYLLA, nextWeek, PATIENT_ALPHA, PATIENT_MARIAM, tokenFor } from './helpers';

const app = createApp();
afterAll(() => pool.end());

const mariam = tokenFor(PATIENT_MARIAM);
const alpha = tokenFor(PATIENT_ALPHA);

const book = (token: string, body: object) =>
  request(app).post('/api/rendez-vous').set('Authorization', token).send(body);

describe('Accès', () => {
  it('refuse sans connexion (401)', async () => {
    await request(app).get('/api/rendez-vous/mes-rendez-vous').expect(401);
  });

  it('refuse un jeton invalide (401)', async () => {
    await request(app).get('/api/rendez-vous/mes-rendez-vous').set('Authorization', 'Bearer abc').expect(401);
  });

  it('refuse un médecin ou un admin sur les routes patient (403)', async () => {
    await request(app)
      .get('/api/rendez-vous/mes-rendez-vous')
      .set('Authorization', tokenFor(2, 'MEDECIN', DR_DIALLO))
      .expect(403);
    await request(app).get('/api/rendez-vous/mes-rendez-vous').set('Authorization', tokenFor(1, 'ADMIN')).expect(403);
  });
});

describe('Réservation', () => {
  it('réserve un créneau libre (201)', async () => {
    const res = await book(mariam, {
      medecinId: DR_DIALLO,
      debut: at(nextWeek(1), '09:30'),
      motif: 'Palpitations',
    }).expect(201);

    expect(res.body).toMatchObject({
      statut: 'CONFIRME',
      motif: 'Palpitations',
      medecin: { id: DR_DIALLO },
      centre: { nom: 'Centre Médical de Kaloum' },
    });
    expect(new Date(res.body.fin).getTime() - new Date(res.body.debut).getTime()).toBe(30 * 60 * 1000);
  });

  it('le créneau réservé disparaît des créneaux libres', async () => {
    const res = await request(app).get(`/api/medecins/${DR_DIALLO}/creneaux?date=${nextWeek(1)}`).expect(200);
    expect(res.body.creneaux.map((c: { heure: string }) => c.heure)).not.toContain('09:30');
  });

  it('refuse un créneau déjà réservé (409)', async () => {
    const res = await book(alpha, { medecinId: DR_DIALLO, debut: at(nextWeek(1), '09:30') }).expect(409);
    expect(res.body.code).toBe('SLOT_UNAVAILABLE');
  });

  it('deux réservations simultanées du même créneau : une seule réussit', async () => {
    const body = { medecinId: DR_DIALLO, debut: at(nextWeek(1), '10:00') };
    const [a, b] = await Promise.all([book(mariam, body), book(alpha, body)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
  });

  it('refuse une heure qui n’est pas un début de créneau (409)', async () => {
    const res = await book(mariam, { medecinId: DR_DIALLO, debut: at(nextWeek(1), '09:10') }).expect(409);
    expect(res.body.code).toBe('SLOT_UNAVAILABLE');
  });

  it('refuse une heure hors des horaires de travail (409)', async () => {
    await book(mariam, { medecinId: DR_DIALLO, debut: at(nextWeek(1), '12:30') }).expect(409);
    await book(mariam, { medecinId: DR_DIALLO, debut: at(nextWeek(5), '09:00') }).expect(409); // samedi
  });

  it('refuse pendant une absence du médecin (409 DOCTOR_ABSENT)', async () => {
    const res = await book(mariam, { medecinId: DR_SYLLA, debut: at(nextWeek(0), '09:00') }).expect(409);
    expect(res.body.code).toBe('DOCTOR_ABSENT');
    expect(res.body.details.absence.motif).toBe('CONGES');
  });

  it('refuse un créneau passé (400)', async () => {
    const res = await book(mariam, { medecinId: DR_DIALLO, debut: '2020-01-06T09:00:00Z' }).expect(400);
    expect(res.body.code).toBe('SLOT_IN_PAST');
  });

  it('refuse deux rendez-vous à la même heure pour un même patient (409 PATIENT_BUSY)', async () => {
    // Mariam a déjà un RDV lundi prochain à 14:00 avec le Dr Diallo (jeu de données)
    const res = await book(mariam, { medecinId: DR_CONDE, debut: at(nextWeek(0), '14:00') }).expect(409);
    expect(res.body.code).toBe('PATIENT_BUSY');
  });

  it('refuse des données invalides (400)', async () => {
    const res = await book(mariam, { medecinId: 'abc', debut: 'demain' }).expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('refuse un médecin inconnu (404)', async () => {
    await book(mariam, { medecinId: 999, debut: at(nextWeek(0), '09:00') }).expect(404);
  });
});

describe('Mes rendez-vous et annulation', () => {
  let rdvId: number;

  beforeAll(async () => {
    const res = await book(mariam, { medecinId: DR_CONDE, debut: at(nextWeek(1), '11:00') }).expect(201);
    rdvId = res.body.id;
  });

  it('liste uniquement les rendez-vous du patient connecté', async () => {
    const res = await request(app).get('/api/rendez-vous/mes-rendez-vous').set('Authorization', mariam).expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.every((r: { patient: { id: number } }) => r.patient.id === PATIENT_MARIAM)).toBe(true);
  });

  it('un patient ne peut pas annuler le rendez-vous d’un autre (404)', async () => {
    await request(app).patch(`/api/rendez-vous/${rdvId}/annuler`).set('Authorization', alpha).send({}).expect(404);
  });

  it('annule son rendez-vous : statut ANNULE, sans suppression', async () => {
    const res = await request(app)
      .patch(`/api/rendez-vous/${rdvId}/annuler`)
      .set('Authorization', mariam)
      .send({ motif: 'Empêchement' })
      .expect(200);
    expect(res.body).toMatchObject({ statut: 'ANNULE', annulePar: 'PATIENT', motifAnnulation: 'Empêchement' });
    expect(res.body.annuleLe).not.toBeNull();
  });

  it('le créneau annulé redevient libre et peut être réservé par un autre patient', async () => {
    const res = await request(app).get(`/api/medecins/${DR_CONDE}/creneaux?date=${nextWeek(1)}`).expect(200);
    expect(res.body.creneaux.map((c: { heure: string }) => c.heure)).toContain('11:00');
    await book(alpha, { medecinId: DR_CONDE, debut: at(nextWeek(1), '11:00') }).expect(201);
  });

  it('refuse d’annuler deux fois (409)', async () => {
    const res = await request(app).patch(`/api/rendez-vous/${rdvId}/annuler`).set('Authorization', mariam).send({}).expect(409);
    expect(res.body.code).toBe('NOT_CANCELLABLE');
  });
});
