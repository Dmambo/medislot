import { Router } from 'express';
import { idParam } from '../../utils/validation';
import { getCentre, listCentres, listSpecialitesOfCentre } from './centres.service';

export const centresRouter = Router();

// GET /api/centres
centresRouter.get('/', async (_req, res) => {
  res.json(await listCentres());
});

// GET /api/centres/:id
centresRouter.get('/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await getCentre(id));
});

// GET /api/centres/:id/specialites
centresRouter.get('/:id/specialites', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await listSpecialitesOfCentre(id));
});
