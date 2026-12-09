import express, { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { dateString, idParam, optionalId } from '../../utils/validation';
import { cancelImpactedRendezVous, createAbsence, deleteAbsence, listAbsences } from '../absences/absences.service';
import { createHoraire, deleteHoraire, listHoraires, updateHoraire } from '../horaires/horaires.service';
import { absenceSchema, horaireSchema } from '../medecin-space/medecin-space.routes';
import { listRendezVousOfMedecin } from '../medecin-space/medecin-space.service';
import { PHOTO_MAX_BYTES, PHOTO_TYPES, removePhoto, savePhoto } from '../medecins/photos.service';
import { addDays, todayLocal } from '../../utils/dates';
import {
  cancelByAdmin,
  createCentre,
  createMedecin,
  createSpecialite,
  deleteCentre,
  deleteMedecin,
  deleteSpecialite,
  getAdminDashboard,
  getMedecinAdmin,
  listMedecinsAdmin,
  listRendezVousAdmin,
  updateCentre,
  updateMedecin,
  updateSpecialite,
} from './admin.service';

/** Administration : /api/admin/… (rôle ADMIN uniquement) */
export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('ADMIN'));

const text = (max: number, label: string) => z.string().trim().min(2, `${label} : 2 caractères minimum.`).max(max);
const centreSchema = z.object({ nom: text(150, 'Nom'), adresse: text(255, 'Adresse'), contact: text(100, 'Contact') });
const specialiteSchema = z.object({ nom: text(100, 'Nom') });
const medecinBase = {
  nom: text(150, 'Nom'),
  specialiteId: z.number().int().positive(),
  centreId: z.number().int().positive(),
  email: z.email('Adresse e-mail invalide.').max(255),
  telephone: z.string().trim().max(30).optional(),
};
const medecinCreateSchema = z.object({
  ...medecinBase,
  motDePasse: z.string().min(8, 'Mot de passe : 8 caractères minimum.').max(72),
  horairesParDefaut: z.boolean().default(true),
});
const medecinUpdateSchema = z.object(medecinBase);
const nestedParams = z.object({ id: z.coerce.number().int().positive(), sub: z.coerce.number().int().positive() });

// ---------- Vue d'ensemble ----------
adminRouter.get('/dashboard', async (_req, res) => {
  res.json(await getAdminDashboard());
});

// ---------- Centres ----------
adminRouter.post('/centres', async (req, res) => {
  res.status(201).json(await createCentre(centreSchema.parse(req.body)));
});
adminRouter.put('/centres/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await updateCentre(id, centreSchema.parse(req.body)));
});
adminRouter.delete('/centres/:id', async (req, res) => {
  await deleteCentre(idParam.parse(req.params).id);
  res.status(204).end();
});

// ---------- Spécialités ----------
adminRouter.post('/specialites', async (req, res) => {
  res.status(201).json(await createSpecialite(specialiteSchema.parse(req.body).nom));
});
adminRouter.put('/specialites/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await updateSpecialite(id, specialiteSchema.parse(req.body).nom));
});
adminRouter.delete('/specialites/:id', async (req, res) => {
  await deleteSpecialite(idParam.parse(req.params).id);
  res.status(204).end();
});

// ---------- Médecins ----------
adminRouter.get('/medecins', async (req, res) => {
  const f = z.object({ centreId: optionalId, specialiteId: optionalId, q: z.string().max(100).optional() }).parse(req.query);
  res.json(await listMedecinsAdmin(f));
});
adminRouter.get('/medecins/:id', async (req, res) => {
  res.json(await getMedecinAdmin(idParam.parse(req.params).id));
});
adminRouter.post('/medecins', async (req, res) => {
  res.status(201).json(await createMedecin(medecinCreateSchema.parse(req.body)));
});
adminRouter.put('/medecins/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await updateMedecin(id, medecinUpdateSchema.parse(req.body)));
});
adminRouter.delete('/medecins/:id', async (req, res) => {
  await deleteMedecin(idParam.parse(req.params).id);
  res.status(204).end();
});

// Photo du médecin (Neon Object Storage) : envoyer l'image brute, Content-Type image/jpeg|png|webp
adminRouter.put(
  '/medecins/:id/photo',
  express.raw({ type: Object.keys(PHOTO_TYPES), limit: PHOTO_MAX_BYTES }),
  async (req, res) => {
    const { id } = idParam.parse(req.params);
    await savePhoto(id, req.body, req.headers['content-type']);
    res.json(await getMedecinAdmin(id));
  },
);
adminRouter.delete('/medecins/:id/photo', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await removePhoto(id);
  res.json(await getMedecinAdmin(id));
});

// Horaires, absences et rendez-vous d'un médecin (mêmes règles que dans l'espace médecin)
adminRouter.get('/medecins/:id/horaires', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await getMedecinAdmin(id);
  res.json(await listHoraires(id));
});
adminRouter.post('/medecins/:id/horaires', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await getMedecinAdmin(id);
  res.status(201).json(await createHoraire(id, horaireSchema.parse(req.body)));
});
adminRouter.put('/medecins/:id/horaires/:sub', async (req, res) => {
  const { id, sub } = nestedParams.parse(req.params);
  res.json(await updateHoraire(id, sub, horaireSchema.parse(req.body)));
});
adminRouter.delete('/medecins/:id/horaires/:sub', async (req, res) => {
  const { id, sub } = nestedParams.parse(req.params);
  await deleteHoraire(id, sub);
  res.status(204).end();
});
adminRouter.get('/medecins/:id/absences', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await getMedecinAdmin(id);
  res.json(await listAbsences(id));
});
adminRouter.post('/medecins/:id/absences', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await getMedecinAdmin(id);
  res.status(201).json(await createAbsence(id, absenceSchema.parse(req.body)));
});
adminRouter.post('/medecins/:id/absences/:sub/annuler-rendez-vous', async (req, res) => {
  const { id, sub } = nestedParams.parse(req.params);
  res.json(await cancelImpactedRendezVous(id, sub, 'ADMIN'));
});
adminRouter.delete('/medecins/:id/absences/:sub', async (req, res) => {
  const { id, sub } = nestedParams.parse(req.params);
  await deleteAbsence(id, sub);
  res.status(204).end();
});
adminRouter.get('/medecins/:id/rendez-vous', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await getMedecinAdmin(id);
  const today = todayLocal();
  res.json(await listRendezVousOfMedecin(id, today, addDays(today, 30)));
});

// ---------- Rendez-vous ----------
adminRouter.get('/rendez-vous', async (req, res) => {
  const f = z
    .object({
      centreId: optionalId,
      medecinId: optionalId,
      statut: z.enum(['CONFIRME', 'ANNULE', 'TERMINE', 'ABSENT_PATIENT']).optional(),
      from: dateString.optional(),
      to: dateString.optional(),
      q: z.string().max(100).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    })
    .parse(req.query);
  res.json(await listRendezVousAdmin(f));
});
adminRouter.patch('/rendez-vous/:id/annuler', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { motif } = z.object({ motif: z.string().trim().min(3, 'Indiquez la raison de l’annulation.').max(500) }).parse(req.body);
  res.json(await cancelByAdmin(id, motif));
});
