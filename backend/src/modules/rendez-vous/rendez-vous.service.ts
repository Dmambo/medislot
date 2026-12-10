import { MAX_BOOKING_DAYS_AHEAD } from '../../config/constants';
import { query, queryOne, withTransaction } from '../../lib/db';
import { addDays, toLocalDateString, todayLocal } from '../../utils/dates';
import { AppError, isPgError, notFound, PG_UNIQUE_VIOLATION } from '../../utils/errors';
import { findAbsenceOn, findFreeSlots } from '../creneaux/creneaux.service';
import { getMedecin } from '../medecins/medecins.service';

export type StatutRdv = 'CONFIRME' | 'ANNULE' | 'TERMINE' | 'ABSENT_PATIENT';

export interface RendezVous {
  id: number;
  debut: Date;
  fin: Date;
  motif: string | null;
  statut: StatutRdv;
  annulePar: 'PATIENT' | 'MEDECIN' | 'ADMIN' | null;
  motifAnnulation: string | null;
  annuleLe: Date | null;
  createdAt: Date;
  medecin: { id: number; nom: string };
  specialite: { id: number; nom: string };
  centre: { id: number; nom: string; adresse: string; contact: string };
  patient: { id: number; nom: string; telephone: string | null };
}

export const RDV_SELECT = `
  SELECT r.id, r.debut, r.fin, r.motif, r.statut,
         r.annule_par AS "annulePar", r.motif_annulation AS "motifAnnulation",
         r.annule_le AS "annuleLe", r.created_at AS "createdAt",
         json_build_object('id', m.id, 'nom', m.nom) AS medecin,
         json_build_object('id', s.id, 'nom', s.nom) AS specialite,
         json_build_object('id', c.id, 'nom', c.nom, 'adresse', c.adresse, 'contact', c.contact) AS centre,
         json_build_object('id', u.id, 'nom', u.nom, 'telephone', u.telephone) AS patient
  FROM rendez_vous r
  JOIN medecins m    ON m.id = r.medecin_id
  JOIN specialites s ON s.id = m.specialite_id
  JOIN centres c     ON c.id = m.centre_id
  JOIN users u       ON u.id = r.patient_id
`;

export async function getRendezVous(id: number): Promise<RendezVous> {
  const rdv = await queryOne<RendezVous>(`${RDV_SELECT} WHERE r.id = $1`, [id]);
  if (!rdv) throw notFound('Rendez-vous');
  return rdv;
}

/** Rendez-vous d'un patient, du plus récent au plus ancien. */
export function listRendezVousOfPatient(patientId: number): Promise<RendezVous[]> {
  return query<RendezVous>(`${RDV_SELECT} WHERE r.patient_id = $1 ORDER BY r.debut DESC`, [patientId]);
}

/**
 * RÉSERVER UN CRÉNEAU
 * Vérifie toutes les règles métier, puis enregistre le rendez-vous.
 * Si deux personnes réservent le même créneau au même moment,
 * l'index unique de la base refuse la seconde → 409 SLOT_TAKEN.
 */
export async function bookRendezVous(
  patientId: number,
  input: { medecinId: number; debut: Date; motif?: string | undefined },
): Promise<RendezVous> {
  const { medecinId, debut, motif } = input;
  await getMedecin(medecinId); // 404 si inconnu

  if (debut.getTime() <= Date.now()) {
    throw new AppError(400, 'SLOT_IN_PAST', 'Ce créneau est déjà passé.');
  }

  const date = toLocalDateString(debut);
  if (date > addDays(todayLocal(), MAX_BOOKING_DAYS_AHEAD)) {
    throw new AppError(400, 'TOO_FAR_AHEAD', `Réservation possible jusqu’à ${MAX_BOOKING_DAYS_AHEAD} jours à l’avance.`);
  }

  const id = await withTransaction(async (client) => {
    const absence = await findAbsenceOn(medecinId, date, client);
    if (absence) {
      throw new AppError(409, 'DOCTOR_ABSENT', 'Le médecin est absent ce jour-là.', { absence });
    }

    const freeSlots = await findFreeSlots(medecinId, date, date, client);
    const slot = freeSlots.find((s) => s.debut.getTime() === debut.getTime());
    if (!slot) {
      throw new AppError(409, 'SLOT_UNAVAILABLE', 'Ce créneau n’est pas disponible. Choisissez-en un autre.');
    }

    try {
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO rendez_vous (medecin_id, patient_id, debut, fin, motif)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [medecinId, patientId, slot.debut, slot.fin, motif?.trim() || null],
      );
      return rows[0]!.id;
    } catch (err) {
      if (isPgError(err, PG_UNIQUE_VIOLATION)) {
        if (err.constraint === 'rdv_patient_creneau_unique') {
          throw new AppError(409, 'PATIENT_BUSY', 'Vous avez déjà un rendez-vous à cette heure-là.');
        }
        throw new AppError(409, 'SLOT_TAKEN', 'Ce créneau vient d’être réservé. Choisissez-en un autre.');
      }
      throw err;
    }
  });

  return getRendezVous(id);
}

/**
 * ANNULER (par le patient)
 * Le rendez-vous n'est jamais supprimé : son statut passe à ANNULE,
 * ce qui libère le créneau pour les autres patients.
 */
export async function cancelByPatient(patientId: number, rdvId: number, motif?: string): Promise<RendezVous> {
  const rdv = await queryOne<{ patient_id: number; statut: StatutRdv; debut: Date }>(
    'SELECT patient_id, statut, debut FROM rendez_vous WHERE id = $1',
    [rdvId],
  );

  // Un patient ne voit pas les rendez-vous des autres : même réponse que "introuvable"
  if (!rdv || rdv.patient_id !== patientId) throw notFound('Rendez-vous');

  if (rdv.statut !== 'CONFIRME') {
    throw new AppError(409, 'NOT_CANCELLABLE', 'Ce rendez-vous ne peut plus être annulé.');
  }
  if (rdv.debut.getTime() <= Date.now()) {
    throw new AppError(409, 'ALREADY_STARTED', 'Un rendez-vous passé ou commencé ne peut pas être annulé.');
  }

  await query(
    `UPDATE rendez_vous
     SET statut = 'ANNULE', annule_par = 'PATIENT', motif_annulation = $2, annule_le = now()
     WHERE id = $1`,
    [rdvId, motif?.trim() || null],
  );
  return getRendezVous(rdvId);
}

/**
 * DÉPLACER UN RENDEZ-VOUS vers un autre créneau libre du même médecin.
 * Mêmes vérifications qu'une réservation (horaires, absence, créneau libre, pas dans le passé).
 * `patientId` : si renseigné, le rendez-vous doit appartenir à ce patient (cas du patient connecté).
 */
export async function moveRendezVous(rdvId: number, debut: Date, patientId?: number): Promise<RendezVous> {
  const rdv = await queryOne<{ patient_id: number; medecin_id: number; statut: StatutRdv; debut: Date }>(
    'SELECT patient_id, medecin_id, statut, debut FROM rendez_vous WHERE id = $1',
    [rdvId],
  );
  if (!rdv || (patientId !== undefined && rdv.patient_id !== patientId)) throw notFound('Rendez-vous');
  if (rdv.statut !== 'CONFIRME') {
    throw new AppError(409, 'NOT_MOVABLE', 'Seul un rendez-vous confirmé peut être déplacé.');
  }
  if (rdv.debut.getTime() <= Date.now()) {
    throw new AppError(409, 'ALREADY_STARTED', 'Un rendez-vous passé ou commencé ne peut plus être déplacé.');
  }
  if (debut.getTime() === rdv.debut.getTime()) {
    throw new AppError(400, 'SAME_SLOT', 'Choisissez un créneau différent de l’actuel.');
  }
  if (debut.getTime() <= Date.now()) {
    throw new AppError(400, 'SLOT_IN_PAST', 'Ce créneau est déjà passé.');
  }
  const date = toLocalDateString(debut);
  if (date > addDays(todayLocal(), MAX_BOOKING_DAYS_AHEAD)) {
    throw new AppError(400, 'TOO_FAR_AHEAD', `Réservation possible jusqu’à ${MAX_BOOKING_DAYS_AHEAD} jours à l’avance.`);
  }

  await withTransaction(async (client) => {
    const absence = await findAbsenceOn(rdv.medecin_id, date, client);
    if (absence) throw new AppError(409, 'DOCTOR_ABSENT', 'Le médecin est absent ce jour-là.', { absence });

    const slot = (await findFreeSlots(rdv.medecin_id, date, date, client)).find((s) => s.debut.getTime() === debut.getTime());
    if (!slot) throw new AppError(409, 'SLOT_UNAVAILABLE', 'Ce créneau n’est pas disponible. Choisissez-en un autre.');

    try {
      await client.query('UPDATE rendez_vous SET debut = $2, fin = $3 WHERE id = $1', [rdvId, slot.debut, slot.fin]);
    } catch (err) {
      if (isPgError(err, PG_UNIQUE_VIOLATION)) {
        if (err.constraint === 'rdv_patient_creneau_unique') {
          throw new AppError(409, 'PATIENT_BUSY', 'Le patient a déjà un rendez-vous à cette heure-là.');
        }
        throw new AppError(409, 'SLOT_TAKEN', 'Ce créneau vient d’être réservé. Choisissez-en un autre.');
      }
      throw err;
    }
  });
  return getRendezVous(rdvId);
}
