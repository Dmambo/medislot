import request from 'supertest';
import { createApp } from '../src/create-app';
import { pool } from '../src/lib/db';

const app = createApp();
afterAll(() => pool.end());

const PASSWORD = 'MediSlot2026!'; // mot de passe des comptes de test (database/seed.sql)

describe('Inscription', () => {
  const nouveau = { nom: 'Kadiatou Diallo', email: 'Kadiatou.Diallo@Example.com', telephone: '+224 620 11 22 33', motDePasse: 'motdepasse123' };

  it('crée un compte PATIENT et renvoie un jeton (201)', async () => {
    const res = await request(app).post('/api/auth/register').send(nouveau).expect(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ nom: 'Kadiatou Diallo', email: 'kadiatou.diallo@example.com', role: 'PATIENT', medecin: null });
    expect(res.body.user).not.toHaveProperty('mot_de_passe');
  });

  it('ne stocke jamais le mot de passe en clair', async () => {
    const { rows } = await pool.query("SELECT mot_de_passe FROM users WHERE email = 'kadiatou.diallo@example.com'");
    expect(rows[0].mot_de_passe).not.toBe(nouveau.motDePasse);
    expect(rows[0].mot_de_passe).toMatch(/^\$2[aby]\$10\$/);
  });

  it('refuse un e-mail déjà utilisé, même avec d’autres majuscules (409)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...nouveau, email: 'KADIATOU.DIALLO@example.com' })
      .expect(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('refuse un mot de passe trop court et un e-mail invalide (400)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ nom: 'A', email: 'pas-un-email', motDePasse: '123' })
      .expect(400);
    const champs = res.body.details.map((d: { field: string }) => d.field);
    expect(champs).toEqual(expect.arrayContaining(['nom', 'email', 'motDePasse']));
  });

  it('ignore une tentative de s’inscrire comme ADMIN', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ nom: 'Pirate', email: 'pirate@example.com', motDePasse: 'motdepasse123', role: 'ADMIN' })
      .expect(201);
    expect(res.body.user.role).toBe('PATIENT');
  });
});

describe('Connexion', () => {
  it('connecte un patient et le jeton donne accès à ses rendez-vous', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'patient@medislot.test', motDePasse: PASSWORD }).expect(200);
    expect(res.body.user).toMatchObject({ role: 'PATIENT', nom: 'Mariam Soumah' });

    await request(app).get('/api/rendez-vous/mes-rendez-vous').set('Authorization', `Bearer ${res.body.token}`).expect(200);
  });

  it('connecte un médecin avec sa fiche (spécialité, centre)', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'M.Diallo@medislot.test', motDePasse: PASSWORD }).expect(200);
    expect(res.body.user).toMatchObject({
      role: 'MEDECIN',
      medecin: { id: 1, nom: 'Dr Mamadou Diallo', specialite: 'Cardiologie', centre: 'Centre Médical de Kaloum' },
    });
  });

  it('connecte un admin', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'admin@medislot.test', motDePasse: PASSWORD }).expect(200);
    expect(res.body.user.role).toBe('ADMIN');
  });

  it('même message pour un mauvais mot de passe et un e-mail inconnu (401)', async () => {
    const a = await request(app).post('/api/auth/login').send({ email: 'patient@medislot.test', motDePasse: 'faux' }).expect(401);
    const b = await request(app).post('/api/auth/login').send({ email: 'inconnu@medislot.test', motDePasse: 'faux' }).expect(401);
    expect(a.body).toEqual(b.body);
    expect(a.body.code).toBe('INVALID_CREDENTIALS');
  });
});

describe('Profil (/me)', () => {
  it('renvoie le profil de l’utilisateur connecté', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'patient@medislot.test', motDePasse: PASSWORD });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`).expect(200);
    expect(res.body).toMatchObject({ email: 'patient@medislot.test', role: 'PATIENT' });
  });

  it('refuse sans jeton (401)', async () => {
    await request(app).get('/api/auth/me').expect(401);
  });
});
