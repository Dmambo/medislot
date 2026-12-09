import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import S3rver from 's3rver';
import request from 'supertest';
import { createApp } from '../src/create-app';
import { pool } from '../src/lib/db';
import { DR_DIALLO, PATIENT_ALPHA, tokenFor } from './helpers';

/**
 * Photos des médecins (Neon Object Storage, compatible S3).
 * Ici, un faux serveur S3 local (s3rver) remplace Neon : même API, mêmes variables AWS_*.
 */
const app = createApp();
const admin = tokenFor(1, 'ADMIN');
const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');

let s3: S3rver;

beforeAll(async () => {
  s3 = new S3rver({
    port: 0,
    address: '127.0.0.1',
    silent: true,
    directory: mkdtempSync(path.join(tmpdir(), 's3rver-')),
    configureBuckets: [{ name: 'uploads', configs: [] }],
  });
  const { port } = await s3.run();
  process.env.AWS_ENDPOINT_URL_S3 = `http://127.0.0.1:${port}`;
  process.env.AWS_ACCESS_KEY_ID = 'S3RVER';
  process.env.AWS_SECRET_ACCESS_KEY = 'S3RVER';
  process.env.AWS_REGION = 'us-east-2';
});

afterAll(async () => {
  await s3.close();
  await pool.end();
});

describe('Photo d’un médecin', () => {
  it('seul l’admin peut envoyer une photo', async () => {
    await request(app).put(`/api/admin/medecins/${DR_DIALLO}/photo`).set('Authorization', tokenFor(PATIENT_ALPHA)).set('Content-Type', 'image/png').send(PNG).expect(403);
  });

  it('enregistre la photo dans le bucket et la sert via un lien temporaire', async () => {
    const res = await request(app)
      .put(`/api/admin/medecins/${DR_DIALLO}/photo`)
      .set('Authorization', admin)
      .set('Content-Type', 'image/png')
      .send(PNG)
      .expect(200);
    expect(res.body.photoVersion).toMatch(/^[0-9a-f-]{36}$/);

    // La liste publique des médecins indique la version de la photo
    const list = await request(app).get('/api/medecins?centreId=1&specialiteId=2').expect(200);
    expect(list.body.find((m: { id: number }) => m.id === DR_DIALLO).photoVersion).toBe(res.body.photoVersion);

    // L'adresse publique redirige vers un lien signé ; le fichier téléchargé est identique
    const redirect = await request(app).get(`/api/medecins/${DR_DIALLO}/photo`).expect(302);
    const location = redirect.headers['location']!;
    expect(location).toContain('X-Amz-Signature');
    const file = await fetch(location);
    expect(file.status).toBe(200);
    expect(Buffer.from(await file.arrayBuffer()).equals(PNG)).toBe(true);
  });

  it('remplace l’ancienne photo par une nouvelle version', async () => {
    const before = (await request(app).get(`/api/admin/medecins/${DR_DIALLO}`).set('Authorization', admin)).body.photoVersion;
    const res = await request(app).put(`/api/admin/medecins/${DR_DIALLO}/photo`).set('Authorization', admin).set('Content-Type', 'image/webp').send(PNG).expect(200);
    expect(res.body.photoVersion).not.toBe(before);
  });

  it('refuse un format non image (415) et un fichier trop gros (413)', async () => {
    const pdf = await request(app).put(`/api/admin/medecins/${DR_DIALLO}/photo`).set('Authorization', admin).set('Content-Type', 'application/pdf').send(Buffer.from('%PDF')).expect(415);
    expect(pdf.body.code).toBe('UNSUPPORTED_FILE');
    const big = await request(app).put(`/api/admin/medecins/${DR_DIALLO}/photo`).set('Authorization', admin).set('Content-Type', 'image/jpeg').send(Buffer.alloc(2 * 1024 * 1024 + 1)).expect(413);
    expect(big.body.code).toBe('FILE_TOO_LARGE');
  });

  it('supprime la photo', async () => {
    const res = await request(app).delete(`/api/admin/medecins/${DR_DIALLO}/photo`).set('Authorization', admin).expect(200);
    expect(res.body.photoVersion).toBeNull();
    await request(app).get(`/api/medecins/${DR_DIALLO}/photo`).expect(404);
  });
});
