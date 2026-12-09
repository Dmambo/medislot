import { Router } from 'express';
import { z } from 'zod';
import { dateString, idParam, optionalId } from '../../utils/validation';
import { getDaySlots } from '../creneaux/creneaux.service';
import { getMedecin, listMedecinsAvecDispo } from './medecins.service';
import { photoUrl } from './photos.service';

export const medecinsRouter = Router();

// GET /api/medecins?centreId=1&specialiteId=2
medecinsRouter.get('/', async (req, res) => {
  const filters = z.object({ centreId: optionalId, specialiteId: optionalId }).parse(req.query);
  res.json(await listMedecinsAvecDispo(filters));
});

// GET /api/medecins/:id
medecinsRouter.get('/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await getMedecin(id));
});

// GET /api/medecins/:id/creneaux?date=2026-12-10
medecinsRouter.get('/:id/creneaux', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { date } = z.object({ date: dateString }).parse(req.query);
  await getMedecin(id); // 404 si le médecin n'existe pas
  res.json(await getDaySlots(id, date));
});

// GET /api/medecins/:id/photo  → redirection vers un lien temporaire (Neon Object Storage)
medecinsRouter.get('/:id/photo', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const url = await photoUrl(id);
  res.set('Cache-Control', 'public, max-age=300');
  res.redirect(302, url);
});
