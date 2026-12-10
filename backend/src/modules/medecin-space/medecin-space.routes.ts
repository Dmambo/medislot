import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { AppError } from '../../utils/errors';
import { dateString, idParam } from '../../utils/validation';
import { cancelImpactedRendezVous, createAbsence, deleteAbsence, listAbsences, updateAbsence } from '../absences/absences.service';
import { createHoraire, deleteHoraire, listHoraires, updateHoraire } from '../horaires/horaires.service';
import { getDashboard, getAgenda, updateStatutByMedecin } from './medecin-space.service';

/**
 * Espace médecin : /api/medecin/me/…
 * Le médecin ne voit et ne modifie QUE ses propres données (id pris dans le jeton, jamais dans l'URL).
 */
export const medecinSpaceRouter = Router();
medecinSpaceRouter.use(requireAuth, requireRole('MEDECIN'));

const medecinId = (req: Express.Request): number => {
  if (!req.user?.medecinId) throw new AppError(403, 'FORBIDDEN', 'Compte médecin non lié à une fiche.');
  return req.user.medecinId;
};

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Heure attendue au format HH:MM.');
export const horaireSchema = z.object({
  jourSemaine: z.number().int().min(1).max(7),
  heureDebut: time,
  heureFin: time,
});
export const absenceSchema = z.object({
  dateDebut: dateString,
  dateFin: dateString,
  motif: z.enum(['MALADIE', 'CONGES', 'AUTRE']),
  commentaire: z.string().max(500).optional(),
});
const statutSchema = z.discriminatedUnion('statut', [
  z.object({ statut: z.literal('TERMINE') }),
  z.object({ statut: z.literal('ABSENT_PATIENT') }),
  z.object({ statut: z.literal('ANNULE'), motif: z.string().trim().min(3, 'Indiquez la raison de l’annulation.').max(500) }),
]);

// ---------- Tableau de bord & agenda ----------
medecinSpaceRouter.get('/dashboard', async (req, res) => {
  res.json(await getDashboard(medecinId(req)));
});

medecinSpaceRouter.get('/rendez-vous', async (req, res) => {
  const { from, to } = z.object({ from: dateString.optional(), to: dateString.optional() }).parse(req.query);
  res.json(await getAgenda(medecinId(req), from, to));
});

medecinSpaceRouter.patch('/rendez-vous/:id/statut', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await updateStatutByMedecin(medecinId(req), id, statutSchema.parse(req.body)));
});

// ---------- Horaires ----------
medecinSpaceRouter.get('/horaires', async (req, res) => {
  res.json(await listHoraires(medecinId(req)));
});
medecinSpaceRouter.post('/horaires', async (req, res) => {
  res.status(201).json(await createHoraire(medecinId(req), horaireSchema.parse(req.body)));
});
medecinSpaceRouter.put('/horaires/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await updateHoraire(medecinId(req), id, horaireSchema.parse(req.body)));
});
medecinSpaceRouter.delete('/horaires/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await deleteHoraire(medecinId(req), id);
  res.status(204).end();
});

// ---------- Absences ----------
medecinSpaceRouter.get('/absences', async (req, res) => {
  res.json(await listAbsences(medecinId(req)));
});
medecinSpaceRouter.post('/absences', async (req, res) => {
  res.status(201).json(await createAbsence(medecinId(req), absenceSchema.parse(req.body)));
});
medecinSpaceRouter.put('/absences/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await updateAbsence(medecinId(req), id, absenceSchema.parse(req.body)));
});
medecinSpaceRouter.post('/absences/:id/annuler-rendez-vous', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await cancelImpactedRendezVous(medecinId(req), id, 'MEDECIN'));
});
medecinSpaceRouter.delete('/absences/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await deleteAbsence(medecinId(req), id);
  res.status(204).end();
});
