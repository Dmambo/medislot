/**
 * Nouvelles opérations CRUD : modifier une absence, déplacer un rendez-vous,
 * l'admin réserve pour un patient, gestion des patients, profil et mot de passe.
 * Médecins utilisés ici uniquement : Dr Barry (7) et Dr Cissé (10).
 */
import request from 'supertest';
import { createApp } from '../src/create-app';
import { pool } from '../src/lib/db';
import { at, nextWeek, PATIENT_ALPHA, PATIENT_MARIAM, tokenFor } from './helpers';

const app = createApp();
afterAll(() => pool.end());

const DR_BARRY = 7; // compte utilisateur 8
const DR_CISSE = 10; // compte utilisateur 11
const admin = tokenFor(1, 'ADMIN');
const barry = tokenFor(8, 'MEDECIN', DR_BARRY);
const mariam = tokenFor(PATIENT_MARIAM);
const alpha = tokenFor(PATIENT_ALPHA);
const mercredi = nextWeek(2);
const jeudi = nextWeek(3);

describe('Modifier une absence', () => {
  let absenceId: number;

  it('le médecin modifie les dates et le motif de son absence', async () => {
    const created = await request(app)
      .post('/api/medecin/me/absences')
      .set('Authorization', barry)
      .send({ dateDebut: nextWeek(7), dateFin: nextWeek(7), motif: 'AUTRE' })
      .expect(201);
    absenceId = created.body.absence.id;

    const res = await request(app)
      .put(`/api/medecin/me/absences/${absenceId}`)
      .set('Authorization', barry)
      .send({ dateDebut: nextWeek(7), dateFin: nextWeek(8), motif: 'CONGES', commentaire: 'Prolongé' })
      .expect(200);
    expect(res.body.absence).toMatchObject({ id: absenceId, dateFin: nextWeek(8), motif: 'CONGES', commentaire: 'Prolongé' });
    expect(res.body.rendezVousImpactes).toEqual([]);
  });

  it('refuse des dates incohérentes (400)', async () => {
    await request(app)
      .put(`/api/medecin/me/absences/${absenceId}`)
      .set('Authorization', barry)
      .send({ dateDebut: nextWeek(8), dateFin: nextWeek(7), motif: 'CONGES' })
      .expect(400);
  });

  it('refuse de chevaucher une autre absence (409)', async () => {
    const other = await request(app)
      .post('/api/medecin/me/absences')
      .set('Authorization', barry)
      .send({ dateDebut: nextWeek(14), dateFin: nextWeek(14), motif: 'AUTRE' })
      .expect(201);
    const res = await request(app)
      .put(`/api/medecin/me/absences/${absenceId}`)
      .set('Authorization', barry)
      .send({ dateDebut: nextWeek(7), dateFin: nextWeek(14), motif: 'CONGES' })
      .expect(409);
    expect(res.body.code).toBe('ABSENCE_OVERLAP');
    await request(app).delete(`/api/medecin/me/absences/${other.body.absence.id}`).set('Authorization', barry).expect(204);
  });

  it('un autre médecin ne peut pas la modifier (404)', async () => {
    await request(app)
      .put(`/api/medecin/me/absences/${absenceId}`)
      .set('Authorization', tokenFor(2, 'MEDECIN', 1))
      .send({ dateDebut: nextWeek(7), dateFin: nextWeek(7), motif: 'CONGES' })
      .expect(404);
  });

  it('l’admin peut aussi la modifier', async () => {
    const res = await request(app)
      .put(`/api/admin/medecins/${DR_BARRY}/absences/${absenceId}`)
      .set('Authorization', admin)
      .send({ dateDebut: nextWeek(9), dateFin: nextWeek(9), motif: 'MALADIE' })
      .expect(200);
    expect(res.body.absence).toMatchObject({ dateDebut: nextWeek(9), motif: 'MALADIE' });
  });
});

describe('Déplacer un rendez-vous (patient)', () => {
  let rdvId: number;

  beforeAll(async () => {
    const res = await request(app)
      .post('/api/rendez-vous')
      .set('Authorization', mariam)
      .send({ medecinId: DR_BARRY, debut: at(mercredi, '08:00'), motif: 'Contrôle' })
      .expect(201);
    rdvId = res.body.id;
  });

  it('déplace vers un créneau libre et libère l’ancien', async () => {
    const res = await request(app)
      .patch(`/api/rendez-vous/${rdvId}/deplacer`)
      .set('Authorization', mariam)
      .send({ debut: at(mercredi, '09:00') })
      .expect(200);
    expect(res.body).toMatchObject({ id: rdvId, statut: 'CONFIRME', motif: 'Contrôle' });
    expect(res.body.debut).toBe(new Date(at(mercredi, '09:00')).toISOString());

    const slots = await request(app).get(`/api/medecins/${DR_BARRY}/creneaux?date=${mercredi}`).expect(200);
    const heures = slots.body.creneaux.map((c: { heure: string }) => c.heure);
    expect(heures).toContain('08:00');
    expect(heures).not.toContain('09:00');
  });

  it('refuse un créneau déjà pris (409)', async () => {
    await request(app)
      .post('/api/rendez-vous')
      .set('Authorization', alpha)
      .send({ medecinId: DR_BARRY, debut: at(mercredi, '10:00') })
      .expect(201);
    const res = await request(app)
      .patch(`/api/rendez-vous/${rdvId}/deplacer`)
      .set('Authorization', mariam)
      .send({ debut: at(mercredi, '10:00') })
      .expect(409);
    expect(res.body.code).toBe('SLOT_UNAVAILABLE');
  });

  it('refuse le même créneau, le passé et hors horaires', async () => {
    await request(app).patch(`/api/rendez-vous/${rdvId}/deplacer`).set('Authorization', mariam).send({ debut: at(mercredi, '09:00') }).expect(400);
    await request(app).patch(`/api/rendez-vous/${rdvId}/deplacer`).set('Authorization', mariam).send({ debut: '2020-01-06T09:00:00Z' }).expect(400);
    await request(app).patch(`/api/rendez-vous/${rdvId}/deplacer`).set('Authorization', mariam).send({ debut: at(mercredi, '13:00') }).expect(409);
  });

  it('un autre patient ne peut pas le déplacer (404)', async () => {
    await request(app).patch(`/api/rendez-vous/${rdvId}/deplacer`).set('Authorization', alpha).send({ debut: at(mercredi, '11:00') }).expect(404);
  });

  it('un rendez-vous annulé ne se déplace plus (409)', async () => {
    await request(app).patch(`/api/rendez-vous/${rdvId}/annuler`).set('Authorization', mariam).send({}).expect(200);
    const res = await request(app).patch(`/api/rendez-vous/${rdvId}/deplacer`).set('Authorization', mariam).send({ debut: at(mercredi, '11:00') }).expect(409);
    expect(res.body.code).toBe('NOT_MOVABLE');
  });
});

describe('L’admin gère les patients et leurs rendez-vous', () => {
  let patientId: number;
  let rdvId: number;

  it('crée un patient avec un mot de passe provisoire, qui peut se connecter', async () => {
    const res = await request(app)
      .post('/api/admin/patients')
      .set('Authorization', admin)
      .send({ nom: 'Kadiatou Touré', email: 'kadiatou@test.gn', telephone: '+224 620 00 00 01', motDePasse: 'Provisoire1' })
      .expect(201);
    patientId = res.body.id;
    expect(res.body).toMatchObject({ nom: 'Kadiatou Touré', nbRendezVous: 0, prochainRendezVous: null });
    expect(res.body.motDePasse).toBeUndefined();
    await request(app).post('/api/auth/login').send({ email: 'kadiatou@test.gn', motDePasse: 'Provisoire1' }).expect(200);
  });

  it('refuse un e-mail déjà utilisé (409)', async () => {
    const res = await request(app)
      .post('/api/admin/patients')
      .set('Authorization', admin)
      .send({ nom: 'Doublon', email: 'KADIATOU@test.gn', motDePasse: 'Provisoire1' })
      .expect(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('cherche et modifie un patient', async () => {
    const list = await request(app).get('/api/admin/patients?q=kadia').set('Authorization', admin).expect(200);
    expect(list.body.items.map((p: { id: number }) => p.id)).toEqual([patientId]);
    const res = await request(app)
      .put(`/api/admin/patients/${patientId}`)
      .set('Authorization', admin)
      .send({ nom: 'Kadiatou Touré-Bah', email: 'kadiatou@test.gn', telephone: '' })
      .expect(200);
    expect(res.body).toMatchObject({ nom: 'Kadiatou Touré-Bah', telephone: null });
  });

  it('ne gère que des patients (404 pour un médecin)', async () => {
    await request(app).get('/api/admin/patients/2').set('Authorization', admin).expect(404);
  });

  it('réserve un rendez-vous pour ce patient', async () => {
    const res = await request(app)
      .post('/api/admin/rendez-vous')
      .set('Authorization', admin)
      .send({ patientId, medecinId: DR_CISSE, debut: at(jeudi, '08:30'), motif: 'Appel téléphonique' })
      .expect(201);
    rdvId = res.body.id;
    expect(res.body).toMatchObject({ statut: 'CONFIRME', patient: { id: patientId } });

    const filtered = await request(app).get(`/api/admin/rendez-vous?patientId=${patientId}`).set('Authorization', admin).expect(200);
    expect(filtered.body.items.map((r: { id: number }) => r.id)).toEqual([rdvId]);
  });

  it('refuse de réserver pour un compte qui n’est pas patient (404)', async () => {
    await request(app)
      .post('/api/admin/rendez-vous')
      .set('Authorization', admin)
      .send({ patientId: 2, medecinId: DR_CISSE, debut: at(jeudi, '09:00') })
      .expect(404);
  });

  it('déplace ce rendez-vous', async () => {
    const res = await request(app)
      .patch(`/api/admin/rendez-vous/${rdvId}/deplacer`)
      .set('Authorization', admin)
      .send({ debut: at(jeudi, '10:30') })
      .expect(200);
    expect(res.body.debut).toBe(new Date(at(jeudi, '10:30')).toISOString());
  });

  it('ne supprime pas un patient qui a un historique (409), mais supprime un patient sans rendez-vous', async () => {
    const res = await request(app).delete(`/api/admin/patients/${patientId}`).set('Authorization', admin).expect(409);
    expect(res.body.code).toBe('PATIENT_HAS_HISTORY');

    const vide = await request(app)
      .post('/api/admin/patients')
      .set('Authorization', admin)
      .send({ nom: 'Compte à supprimer', email: 'supprimer@test.gn', motDePasse: 'Provisoire1' })
      .expect(201);
    await request(app).delete(`/api/admin/patients/${vide.body.id}`).set('Authorization', admin).expect(204);
    await request(app).get(`/api/admin/patients/${vide.body.id}`).set('Authorization', admin).expect(404);
  });

  it('un patient n’a pas accès à ces routes (403)', async () => {
    await request(app).get('/api/admin/patients').set('Authorization', mariam).expect(403);
  });
});

describe('Mon profil', () => {
  it('le patient modifie son nom, son e-mail et son téléphone', async () => {
    const login = await request(app).post('/api/auth/register').send({ nom: 'Profil Test', email: 'profil@test.gn', motDePasse: 'MotDePasse1' }).expect(201);
    const token = `Bearer ${login.body.token}`;
    const res = await request(app)
      .put('/api/auth/me')
      .set('Authorization', token)
      .send({ nom: 'Profil Modifié', email: 'profil2@test.gn', telephone: '+224 620 11 22 33' })
      .expect(200);
    expect(res.body).toMatchObject({ nom: 'Profil Modifié', email: 'profil2@test.gn', telephone: '+224 620 11 22 33' });

    // mot de passe : l'actuel est obligatoire
    const wrong = await request(app).put('/api/auth/me/mot-de-passe').set('Authorization', token).send({ actuel: 'faux', nouveau: 'NouveauMdp1' }).expect(400);
    expect(wrong.body.code).toBe('WRONG_PASSWORD');
    await request(app).put('/api/auth/me/mot-de-passe').set('Authorization', token).send({ actuel: 'MotDePasse1', nouveau: 'NouveauMdp1' }).expect(204);
    await request(app).post('/api/auth/login').send({ email: 'profil2@test.gn', motDePasse: 'NouveauMdp1' }).expect(200);
    await request(app).post('/api/auth/login').send({ email: 'profil2@test.gn', motDePasse: 'MotDePasse1' }).expect(401);
  });

  it('refuse un e-mail déjà pris (409)', async () => {
    const res = await request(app).put('/api/auth/me').set('Authorization', alpha).send({ email: 'admin@medislot.test' }).expect(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('un médecin ne change pas son nom affiché', async () => {
    const before = await request(app).get('/api/auth/me').set('Authorization', barry).expect(200);
    const res = await request(app)
      .put('/api/auth/me')
      .set('Authorization', barry)
      .send({ nom: 'Autre Nom', email: before.body.email, telephone: '+224 620 99 99 99' })
      .expect(200);
    expect(res.body.nom).toBe(before.body.nom);
    expect(res.body.telephone).toBe('+224 620 99 99 99');
  });
});
