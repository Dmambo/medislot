import request from 'supertest';
import { createApp } from '../src/create-app';
import { pool } from '../src/lib/db';
import { DR_DIALLO, DR_SYLLA } from './helpers';

const app = createApp();
afterAll(() => pool.end());

describe('Centres, spécialités, médecins', () => {
  it('liste les 4 centres avec leurs compteurs', async () => {
    const res = await request(app).get('/api/centres').expect(200);
    expect(res.body).toHaveLength(4);
    const kaloum = res.body.find((c: { id: number }) => c.id === 1);
    expect(kaloum).toMatchObject({ nom: 'Centre Médical de Kaloum', nbMedecins: 5, nbSpecialites: 4 });
  });

  it('ne propose que les spécialités présentes dans le centre', async () => {
    const res = await request(app).get('/api/centres/1/specialites').expect(200);
    const noms = res.body.map((s: { nom: string }) => s.nom);
    expect(noms).toEqual(['Cardiologie', 'Dermatologie', 'Gynécologie', 'Médecine générale']);
    expect(noms).not.toContain('Pédiatrie'); // aucun pédiatre à Kaloum
    expect(res.body.find((s: { nom: string }) => s.nom === 'Cardiologie').nbMedecins).toBe(2);
  });

  it('filtre les médecins par centre et spécialité, avec absence et prochain créneau', async () => {
    const res = await request(app).get('/api/medecins?centreId=1&specialiteId=2').expect(200);
    expect(res.body.map((m: { id: number }) => m.id).sort()).toEqual([DR_DIALLO, DR_SYLLA]);

    const sylla = res.body.find((m: { id: number }) => m.id === DR_SYLLA);
    expect(sylla.absenceEnCours).toMatchObject({ motif: 'CONGES' });

    const diallo = res.body.find((m: { id: number }) => m.id === DR_DIALLO);
    expect(diallo.absenceEnCours).toBeNull();
    expect(diallo.prochainCreneau).not.toBeNull();
  });

  it('renvoie 404 pour un centre inconnu et 400 pour un id invalide', async () => {
    await request(app).get('/api/centres/999').expect(404);
    await request(app).get('/api/centres/abc').expect(400);
  });

  it('renvoie 404 JSON pour une route inconnue', async () => {
    const res = await request(app).get('/api/nimporte-quoi').expect(404);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
  });
});
