import { env } from '../../config/env';
import { query, queryOne } from '../../lib/db';
import { addDays, todayLocal } from '../../utils/dates';
import { AppError, notFound } from '../../utils/errors';
import { findAbsenceOn, findFreeSlots } from '../creneaux/creneaux.service';
import { getRendezVous, RDV_SELECT, type RendezVous } from '../rendez-vous/rendez-vous.service';

/** Rendez-vous d'un médecin entre deux dates locales (incluses). */
export function listRendezVousOfMedecin(medecinId: number, from: string, to: string): Promise<RendezVous[]> {
  return query<RendezVous>(
    `${RDV_SELECT}
     WHERE r.medecin_id = $1
       AND (r.debut AT TIME ZONE $4)::date BETWEEN $2::date AND $3::date
     ORDER BY r.debut`,
    [medecinId, from, to, env.APP_TIMEZONE],
  );
}

/** Tableau de bord "Aujourd'hui" du médecin. */
export async function getDashboard(medecinId: number) {
  const today = todayLocal();
  const [rendezVous, libres, absenceEnCours, prochain, prochaineAbsence] = await Promise.all([
    listRendezVousOfMedecin(medecinId, today, today),
    findFreeSlots(medecinId, today, today),
    findAbsenceOn(medecinId, today),
    queryOne<RendezVous>(
      `${RDV_SELECT} WHERE r.medecin_id = $1 AND r.statut = 'CONFIRME' AND r.debut > now() ORDER BY r.debut LIMIT 1`,
      [medecinId],
    ),
    queryOne<{ dateDebut: string; dateFin: string; motif: string }>(
      `SELECT to_char(date_debut, 'YYYY-MM-DD') AS "dateDebut", to_char(date_fin, 'YYYY-MM-DD') AS "dateFin", motif
       FROM absences WHERE medecin_id = $1 AND date_debut > $2::date ORDER BY date_debut LIMIT 1`,
      [medecinId, today],
    ),
  ]);

  const actifs = rendezVous.filter((r) => r.statut !== 'ANNULE');
  return {
    date: today,
    stats: {
      total: actifs.length,
      termines: rendezVous.filter((r) => r.statut === 'TERMINE').length,
      aVenir: rendezVous.filter((r) => r.statut === 'CONFIRME' && new Date(r.debut).getTime() > Date.now()).length,
      creneauxLibres: libres.length,
    },
    prochain,
    absenceEnCours,
    prochaineAbsence,
    rendezVous,
  };
}

/** Agenda sur une période (par défaut : 7 jours à partir d'aujourd'hui, max 62 jours). */
export function getAgenda(medecinId: number, from?: string, to?: string) {
  const start = from ?? todayLocal();
  const end = to ?? addDays(start, 6);
  if (end < start) throw new AppError(400, 'INVALID_RANGE', 'La date de fin doit être après la date de début.');
  if (end > addDays(start, 62)) throw new AppError(400, 'RANGE_TOO_LONG', 'Période limitée à 2 mois.');
  return listRendezVousOfMedecin(medecinId, start, end);
}

export type StatutChange =
  | { statut: 'TERMINE' }
  | { statut: 'ABSENT_PATIENT' }
  | { statut: 'ANNULE'; motif: string };

/**
 * Le médecin met à jour un de SES rendez-vous :
 *  - TERMINE / ABSENT_PATIENT : seulement une fois l'heure du rendez-vous arrivée ;
 *  - ANNULE : seulement avant le rendez-vous, avec une raison (le patient la verra).
 */
export async function updateStatutByMedecin(medecinId: number, rdvId: number, change: StatutChange): Promise<RendezVous> {
  const rdv = await queryOne<{ medecin_id: number; statut: string; debut: Date }>(
    'SELECT medecin_id, statut, debut FROM rendez_vous WHERE id = $1',
    [rdvId],
  );
  if (!rdv || rdv.medecin_id !== medecinId) throw notFound('Rendez-vous');
  if (rdv.statut !== 'CONFIRME') {
    throw new AppError(409, 'ALREADY_CLOSED', 'Ce rendez-vous a déjà été traité.');
  }

  const started = rdv.debut.getTime() <= Date.now();

  if (change.statut === 'ANNULE') {
    if (started) throw new AppError(409, 'ALREADY_STARTED', 'Un rendez-vous commencé ne peut plus être annulé.');
    await query(
      `UPDATE rendez_vous SET statut = 'ANNULE', annule_par = 'MEDECIN', motif_annulation = $2, annule_le = now() WHERE id = $1`,
      [rdvId, change.motif.trim()],
    );
  } else {
    if (!started) {
      throw new AppError(409, 'NOT_STARTED', 'Ce statut ne peut être indiqué qu’à partir de l’heure du rendez-vous.');
    }
    await query('UPDATE rendez_vous SET statut = $2 WHERE id = $1', [rdvId, change.statut]);
  }
  return getRendezVous(rdvId);
}
