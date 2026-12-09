import request from 'supertest';
import { createApp } from '../src/create-app';
import { pool } from '../src/lib/db';
import { at, DR_DIALLO, nextWeek, PATIENT_ALPHA, tokenFor } from './helpers';

const app = createApp();
afterAll(() => pool.end());

const admin = tokenFor(1, 'ADMIN');
const as = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string) =>
  request(app)[method](`/api/admin${path}`).set('Authorization', admin);

describe('Accès admin', () => {
  it('refuse un patient et un médecin (403)', async () => {
    await request(app).get('/api/admin/dashboard').set('Authorization', tokenFor(PATIENT_ALPHA)).expect(403);
    await request(app).get('/api/admin/dashboard').set('Authorization', tokenFor(2, 'MEDECIN', DR_DIALLO)).expect(403);
  });
});

describe('Vue d’ensemble', () => {
  it('renvoie les chiffres du jour, les médecins absents et les dernières annulations', async () => {
    const res = await as('get', '/dashboard').expect(200);
    expect(res.body.parCentre).toHaveLength(4);
    expect(res.body.absents.map((a: { nom: string }) => a.nom)).toEqual(
      expect.arrayContaining(['Dr Mariama Sylla', 'Dr Ousmane Keïta']),
    );
    expect(res.body.totaux).toMatchObject({ centres: 4, medecins: 10 });
    expect(Array.isArray(res.body.annulations)).toBe(true);
  });
});

describe('Centres', () => {
  let id: number;

  it('crée, refuse un doublon, modifie et supprime un centre', async () => {
    const created = await as('post', '/centres').send({ nom: 'Clinique de Lambanyi', adresse: 'Lambanyi, Ratoma', contact: '+224 622 99 99 99' }).expect(201);
    id = created.body.id;
    const dup = await as('post', '/centres').send({ nom: 'Clinique de Lambanyi', adresse: 'Ailleurs', contact: '+224 600' }).expect(409);
    expect(dup.body.code).toBe('NAME_TAKEN');
    await as('put', `/centres/${id}`).send({ nom: 'Clinique de Lambanyi', adresse: 'Carrefour Lambanyi', contact: '+224 622 99 99 98' }).expect(200);
    await as('delete', `/centres/${id}`).expect(204);
    await as('delete', `/centres/${id}`).expect(404);
  });

  it('refuse de supprimer un centre qui a des médecins (409)', async () => {
    const res = await as('delete', '/centres/1').expect(409);
    expect(res.body.code).toBe('IN_USE');
  });

  it('valide les champs (400)', async () => {
    await as('post', '/centres').send({ nom: 'A', adresse: '', contact: '' }).expect(400);
  });
});

describe('Spécialités', () => {
  it('crée, renomme et supprime une spécialité inutilisée', async () => {
    const res = await as('post', '/specialites').send({ nom: 'Ophtalmologie' }).expect(201);
    await as('post', '/specialites').send({ nom: 'Ophtalmologie' }).expect(409);
    await as('put', `/specialites/${res.body.id}`).send({ nom: 'Ophtalmo' }).expect(200);
    await as('delete', `/specialites/${res.body.id}`).expect(204);
  });

  it('refuse de supprimer une spécialité rattachée à des médecins (409)', async () => {
    await as('delete', '/specialites/2').expect(409);
  });
});

describe('Médecins', () => {
  let medecinId: number;
  const email = 'k.toure@medislot.test';

  it('crée la fiche + le compte de connexion + des horaires par défaut', async () => {
    const res = await as('post', '/medecins')
      .send({ nom: 'Dr Kadiatou Touré', specialiteId: 1, centreId: 4, email, motDePasse: 'motdepasse123' })
      .expect(201);
    medecinId = res.body.id;
    expect(res.body).toMatchObject({ specialite: { id: 1 }, centre: { id: 4 }, compte: { email } });

    const login = await request(app).post('/api/auth/login').send({ email, motDePasse: 'motdepasse123' }).expect(200);
    expect(login.body.user).toMatchObject({ role: 'MEDECIN', medecin: { id: medecinId } });

    const slots = await request(app).get(`/api/medecins/${medecinId}/creneaux?date=${nextWeek(0)}`).expect(200);
    expect(slots.body.creneaux).toHaveLength(14); // 08–12 + 14–17
  });

  it('refuse un e-mail déjà utilisé sans laisser de fiche orpheline', async () => {
    const before = await pool.query('SELECT COUNT(*)::int AS n FROM medecins');
    const res = await as('post', '/medecins')
      .send({ nom: 'Dr Doublon', specialiteId: 1, centreId: 4, email: 'M.DIALLO@medislot.test', motDePasse: 'motdepasse123' })
      .expect(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
    const after = await pool.query('SELECT COUNT(*)::int AS n FROM medecins');
    expect(after.rows[0].n).toBe(before.rows[0].n);
  });

  it('filtre la liste et modifie un médecin', async () => {
    const list = await as('get', '/medecins?centreId=4&q=touré').expect(200);
    expect(list.body.map((m: { id: number }) => m.id)).toEqual([medecinId]);
    const res = await as('put', `/medecins/${medecinId}`)
      .send({ nom: 'Dr Kadiatou Touré', specialiteId: 3, centreId: 4, email })
      .expect(200);
    expect(res.body.specialite.nom).toBe('Pédiatrie');
  });

  it('gère les horaires et absences d’un médecin (mêmes règles que l’espace médecin)', async () => {
    const h = await as('get', `/medecins/${medecinId}/horaires`).expect(200);
    expect(h.body).toHaveLength(10);
    await as('post', `/medecins/${medecinId}/horaires`).send({ jourSemaine: 1, heureDebut: '11:00', heureFin: '13:00' }).expect(409);
    await as('delete', `/medecins/${medecinId}/horaires/${h.body[0].id}`).expect(204);

    const abs = await as('post', `/medecins/${medecinId}/absences`)
      .send({ dateDebut: nextWeek(2), dateFin: nextWeek(2), motif: 'AUTRE' })
      .expect(201);
    const slots = await request(app).get(`/api/medecins/${medecinId}/creneaux?date=${nextWeek(2)}`).expect(200);
    expect(slots.body.creneaux).toEqual([]);
    await as('delete', `/medecins/${medecinId}/absences/${abs.body.absence.id}`).expect(204);
  });

  it('annule un rendez-vous avec une raison (annulé par ADMIN)', async () => {
    const booked = await request(app)
      .post('/api/rendez-vous')
      .set('Authorization', tokenFor(PATIENT_ALPHA))
      .send({ medecinId, debut: at(nextWeek(1), '10:00') })
      .expect(201);
    await as('patch', `/rendez-vous/${booked.body.id}/annuler`).send({}).expect(400);
    const res = await as('patch', `/rendez-vous/${booked.body.id}/annuler`).send({ motif: 'Fermeture exceptionnelle' }).expect(200);
    expect(res.body).toMatchObject({ statut: 'ANNULE', annulePar: 'ADMIN' });
    await as('patch', `/rendez-vous/${booked.body.id}/annuler`).send({ motif: 'Encore' }).expect(409);
  });

  it('refuse de supprimer un médecin qui a un historique (409), supprime sinon', async () => {
    await as('delete', `/medecins/${DR_DIALLO}`).expect(409);
    await as('delete', `/medecins/${medecinId}`).expect(409); // a eu un RDV (annulé) → historique gardé

    const vierge = await as('post', '/medecins')
      .send({ nom: 'Dr Sans Rdv', specialiteId: 1, centreId: 4, email: 'sans.rdv@medislot.test', motDePasse: 'motdepasse123', horairesParDefaut: false })
      .expect(201);
    await as('delete', `/medecins/${vierge.body.id}`).expect(204);
    await request(app).post('/api/auth/login').send({ email: 'sans.rdv@medislot.test', motDePasse: 'motdepasse123' }).expect(401);
  });
});

describe('Rendez-vous (tous)', () => {
  it('filtre par médecin et pagine', async () => {
    const res = await as('get', `/rendez-vous?medecinId=${DR_DIALLO}&pageSize=2`).expect(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.total).toBeGreaterThan(2);
    expect(res.body.items.every((r: { medecin: { id: number } }) => r.medecin.id === DR_DIALLO)).toBe(true);
  });

  it('filtre par statut et par nom de patient', async () => {
    const res = await as('get', '/rendez-vous?statut=TERMINE&q=soumah').expect(200);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.items.every((r: { statut: string; patient: { nom: string } }) => r.statut === 'TERMINE' && r.patient.nom === 'Mariam Soumah')).toBe(true);
  });
});
