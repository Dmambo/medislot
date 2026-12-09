import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import { pool } from './lib/db';
import { errorHandler, notFoundHandler } from './middlewares/error-handler';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { centresRouter } from './modules/centres/centres.routes';
import { medecinSpaceRouter } from './modules/medecin-space/medecin-space.routes';
import { medecinsRouter } from './modules/medecins/medecins.routes';
import { rendezVousRouter } from './modules/rendez-vous/rendez-vous.routes';
import { specialitesRouter } from './modules/specialites/specialites.routes';
import './types/auth';

/** Construit l'application Express (utilisée par server.ts et par les tests). */
export function createApp() {
  const app = express();

  app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()) }));
  app.use(express.json({ limit: '100kb' }));

  // Page d'accueil de l'API (adresse nue)
  app.get('/', (_req, res) => {
    res.json({ name: 'MediSlot API', status: 'ok', health: '/api/health', centres: '/api/centres' });
  });

  // Santé du serveur et de la base (utile pour l'hébergeur)
  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/centres', centresRouter);
  app.use('/api/specialites', specialitesRouter);
  app.use('/api/medecins', medecinsRouter);
  app.use('/api/rendez-vous', rendezVousRouter);
  app.use('/api/medecin/me', medecinSpaceRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
