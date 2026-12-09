import { Router } from 'express';
import { listSpecialites } from './specialites.service';

export const specialitesRouter = Router();

// GET /api/specialites
specialitesRouter.get('/', async (_req, res) => {
  res.json(await listSpecialites());
});
