import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { idParam } from '../../utils/validation';
import { bookRendezVous, cancelByPatient, listRendezVousOfPatient, moveRendezVous } from './rendez-vous.service';

export const rendezVousRouter = Router();

// Toutes les routes ci-dessous sont réservées aux patients connectés
rendezVousRouter.use(requireAuth, requireRole('PATIENT'));

const bookSchema = z.object({
  medecinId: z.number().int().positive(),
  debut: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
  motif: z.string().max(500).optional(),
});

export const moveSchema = z.object({
  debut: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
});

const cancelSchema = z.object({
  motif: z.string().max(500).optional(),
});

// POST /api/rendez-vous   { medecinId, debut: "2026-12-10T10:30:00Z", motif? }
rendezVousRouter.post('/', async (req, res) => {
  const input = bookSchema.parse(req.body);
  res.status(201).json(await bookRendezVous(req.user!.id, input));
});

// GET /api/rendez-vous/mes-rendez-vous
rendezVousRouter.get('/mes-rendez-vous', async (req, res) => {
  res.json(await listRendezVousOfPatient(req.user!.id));
});

// PATCH /api/rendez-vous/:id/annuler   { motif? }
rendezVousRouter.patch('/:id/annuler', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { motif } = cancelSchema.parse(req.body ?? {});
  res.json(await cancelByPatient(req.user!.id, id, motif));
});

// PATCH /api/rendez-vous/:id/deplacer   { debut }  → déplace son rendez-vous vers un autre créneau libre
rendezVousRouter.patch('/:id/deplacer', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { debut } = moveSchema.parse(req.body);
  res.json(await moveRendezVous(id, debut, req.user!.id));
});
