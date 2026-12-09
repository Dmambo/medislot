import request from 'supertest';
import { createApp } from '../src/create-app';
import { pool } from '../src/lib/db';
import { addDays, todayLocal } from '../src/utils/dates';
import { DR_DIALLO, nextWeek, PATIENT_ALPHA, PATIENT_MARIAM, tokenFor } from './helpers';

const app = createApp();
afterAll(() => pool.end());

const DR_BALDE = 5; // compte utilisateur 6
const diallo = tokenFor(2, 'MEDECIN', DR_DIALLO);
const balde = tokenFor(6, 'MEDECIN', DR_BALDE);
const api = (path: string) => `/api/medecin/me${path}`;

describe('Accès à l’espace médecin', () => {
  it('refuse sans connexion (401) et pour un patient ou un admin (403)', async () => {
    await request(app).get(api('/dashboard')).expect(401);
    await request(app).get(api('/dashboard')).set('Authorization', tokenFor(PATIENT_MARIAM)).expect(403);
    await request(app).get(api('/dashboard')).set('Authorization', tokenFor(1, 'ADMIN')).expect(403);
  });
});

describe('Tableau de bord et agenda', () => {
  it('renvoie la journée du médecin', async () => {
    const res = await request(app).get(api('/dashboard')).set('Authorization', diallo).expect(200);
    expect(res.body.date).toBe(todayLocal());
    expect(res.body.stats).toEqual(
      expect.objectContaining({ total: expect.any(Number), termines: expect.any(Number), creneauxLibres: expect.any(Number) }),
    );
    expect(Array.isArray(res.body.rendezVous)).toBe(true);
    expect(res.body.prochain).toMatchObject({ medecin: { id: DR_DIALLO }, statut: 'CONFIRME' });
  });

  it('liste uniquement SES rendez-vous sur une période', async () => {
    const monday = nextWeek(0);
    const res = await request(app)
      .get(api(`/rendez-vous?from=${monday}&to=${monday}`))
      .set('Authorization', diallo)
      .expect(200);
    const heures = res.body.map((r: { debut: string }) => r.debut.slice(11, 16));
    expect(heures).toEqual(expect.arrayContaining(['08:30', '14:00']));
    expect(res.body.every((r: { medecin: { id: number } }) => r.medecin.id === DR_DIALLO)).toBe(true);
  });

  it('refuse une période incohérente (400)', async () => {
    await request(app).get(api(`/rendez-vous?from=${nextWeek(3)}&to=${nextWeek(0)}`)).set('Authorization', diallo).expect(400);
  });
});

describe('Changer le statut d’un rendez-vous', () => {
  let passeId: number;
  let futurId: number;

  beforeAll(async () => {
    // Un RDV confirmé il y a 2 heures (inséré directement pour simuler le passage du temps)
    const { rows } = await pool.query(
      `INSERT INTO rendez_vous (medecin_id, patient_id, debut, fin)
       VALUES ($1, $2, date_trunc('minute', now()) - INTERVAL '2 hours', date_trunc('minute', now()) - INTERVAL '90 minutes')
       RETURNING id`,
      [DR_DIALLO, PATIENT_ALPHA],
    );
    passeId = rows[0].id;
    // Un RDV à venir propre à ces tests (vendredi prochain 11:00)
    const futur = await pool.query(
      `INSERT INTO rendez_vous (medecin_id, patient_id, debut, fin)
       VALUES ($1, $2, $3::timestamptz, $3::timestamptz + INTERVAL '30 minutes') RETURNING id`,
      [DR_DIALLO, PATIENT_ALPHA, `${nextWeek(4)}T11:00:00Z`],
    );
    futurId = futur.rows[0].id;
  });

  it('refuse "terminé" avant l’heure du rendez-vous (409)', async () => {
    const res = await request(app).patch(api(`/rendez-vous/${futurId}/statut`)).set('Authorization', diallo).send({ statut: 'TERMINE' }).expect(409);
    expect(res.body.code).toBe('NOT_STARTED');
  });

  it('marque un rendez-vous passé comme terminé, une seule fois', async () => {
    const res = await request(app).patch(api(`/rendez-vous/${passeId}/statut`)).set('Authorization', diallo).send({ statut: 'TERMINE' }).expect(200);
    expect(res.body.statut).toBe('TERMINE');
    const again = await request(app).patch(api(`/rendez-vous/${passeId}/statut`)).set('Authorization', diallo).send({ statut: 'ABSENT_PATIENT' }).expect(409);
    expect(again.body.code).toBe('ALREADY_CLOSED');
  });

  it('exige une raison pour annuler (400)', async () => {
    await request(app).patch(api(`/rendez-vous/${futurId}/statut`)).set('Authorization', diallo).send({ statut: 'ANNULE' }).expect(400);
  });

  it('annule un rendez-vous à venir avec une raison', async () => {
    const res = await request(app)
      .patch(api(`/rendez-vous/${futurId}/statut`))
      .set('Authorization', diallo)
      .send({ statut: 'ANNULE', motif: 'Urgence au bloc' })
      .expect(200);
    expect(res.body).toMatchObject({ statut: 'ANNULE', annulePar: 'MEDECIN', motifAnnulation: 'Urgence au bloc' });
  });

  it('ne peut pas toucher au rendez-vous d’un autre médecin (404)', async () => {
    await request(app).patch(api(`/rendez-vous/${passeId}/statut`)).set('Authorization', balde).send({ statut: 'TERMINE' }).expect(404);
  });
});

describe('Horaires', () => {
  let samediId: number;

  it('liste ses plages horaires', async () => {
    const res = await request(app).get(api('/horaires')).set('Authorization', balde).expect(200);
    expect(res.body).toHaveLength(8); // 5 matinées + 3 après-midi
    expect(res.body[0]).toMatchObject({ jourSemaine: 1, heureDebut: '08:00', heureFin: '12:00' });
  });

  it('ajoute une plage : les créneaux apparaissent aussitôt côté patient', async () => {
    const res = await request(app)
      .post(api('/horaires'))
      .set('Authorization', balde)
      .send({ jourSemaine: 6, heureDebut: '09:00', heureFin: '11:00' })
      .expect(201);
    samediId = res.body.id;
    const slots = await request(app).get(`/api/medecins/${DR_BALDE}/creneaux?date=${nextWeek(5)}`).expect(200);
    expect(slots.body.creneaux.map((c: { heure: string }) => c.heure)).toEqual(['09:00', '09:30', '10:00', '10:30']);
  });

  it('refuse une plage qui en chevauche une autre (409)', async () => {
    const res = await request(app)
      .post(api('/horaires'))
      .set('Authorization', balde)
      .send({ jourSemaine: 1, heureDebut: '11:00', heureFin: '13:00' })
      .expect(409);
    expect(res.body.code).toBe('HORAIRE_OVERLAP');
  });

  it('refuse une fin avant le début (400) et une heure mal écrite (400)', async () => {
    await request(app).post(api('/horaires')).set('Authorization', balde).send({ jourSemaine: 2, heureDebut: '18:00', heureFin: '17:00' }).expect(400);
    await request(app).post(api('/horaires')).set('Authorization', balde).send({ jourSemaine: 2, heureDebut: '8h', heureFin: '17:00' }).expect(400);
  });

  it('modifie puis supprime sa plage ; pas celle d’un autre médecin (404)', async () => {
    await request(app)
      .put(api(`/horaires/${samediId}`))
      .set('Authorization', balde)
      .send({ jourSemaine: 6, heureDebut: '09:00', heureFin: '10:00' })
      .expect(200);
    await request(app).delete(api(`/horaires/${samediId}`)).set('Authorization', diallo).expect(404);
    await request(app).delete(api(`/horaires/${samediId}`)).set('Authorization', balde).expect(204);
  });
});

describe('Absences', () => {
  const jeudi = nextWeek(3);
  const vendredi = nextWeek(4);
  let absenceId: number;

  it('déclare une absence et renvoie les rendez-vous impactés', async () => {
    const res = await request(app)
      .post(api('/absences'))
      .set('Authorization', diallo)
      .send({ dateDebut: jeudi, dateFin: vendredi, motif: 'MALADIE' })
      .expect(201);
    absenceId = res.body.absence.id;
    expect(res.body.absence).toMatchObject({ motif: 'MALADIE', dateDebut: jeudi, dateFin: vendredi, nbRendezVousImpactes: 1 });
    // Mariam avait rendez-vous jeudi prochain à 10:30 (jeu de données)
    expect(res.body.rendezVousImpactes).toHaveLength(1);
    expect(res.body.rendezVousImpactes[0].patient.id).toBe(PATIENT_MARIAM);
  });

  it('les créneaux de la période disparaissent immédiatement', async () => {
    const res = await request(app).get(`/api/medecins/${DR_DIALLO}/creneaux?date=${jeudi}`).expect(200);
    expect(res.body.creneaux).toEqual([]);
    expect(res.body.absence.motif).toBe('MALADIE');
  });

  it('annule d’un coup les rendez-vous impactés', async () => {
    const res = await request(app).post(api(`/absences/${absenceId}/annuler-rendez-vous`)).set('Authorization', diallo).expect(200);
    expect(res.body.nbAnnules).toBe(1);
    const rdvs = await request(app).get('/api/rendez-vous/mes-rendez-vous').set('Authorization', tokenFor(PATIENT_MARIAM));
    const annule = rdvs.body.find((r: { debut: string }) => r.debut.startsWith(jeudi));
    expect(annule).toMatchObject({ statut: 'ANNULE', annulePar: 'MEDECIN', motifAnnulation: 'Absence du médecin (maladie)' });
  });

  it('refuse une absence qui chevauche une autre (409) ou entièrement passée (400)', async () => {
    await request(app).post(api('/absences')).set('Authorization', diallo).send({ dateDebut: vendredi, dateFin: nextWeek(7), motif: 'CONGES' }).expect(409);
    const past = addDays(todayLocal(), -10);
    await request(app).post(api('/absences')).set('Authorization', diallo).send({ dateDebut: past, dateFin: past, motif: 'AUTRE' }).expect(400);
  });

  it('supprime l’absence : les créneaux redeviennent réservables', async () => {
    await request(app).delete(api(`/absences/${absenceId}`)).set('Authorization', balde).expect(404);
    await request(app).delete(api(`/absences/${absenceId}`)).set('Authorization', diallo).expect(204);
    const res = await request(app).get(`/api/medecins/${DR_DIALLO}/creneaux?date=${vendredi}`).expect(200);
    expect(res.body.absence).toBeNull();
    expect(res.body.creneaux.length).toBeGreaterThan(0);
  });
});
