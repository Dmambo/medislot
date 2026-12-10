import { query, queryOne, withTransaction } from '../../lib/db';
import { todayLocal } from '../../utils/dates';
import { AppError, notFound } from '../../utils/errors';
import { RDV_SELECT, type RendezVous } from '../rendez-vous/rendez-vous.service';
import { env } from '../../config/env';

export type MotifAbsence = 'MALADIE' | 'CONGES' | 'AUTRE';

export interface AbsenceDetail {
  id: number;
  medecinId: number;
  dateDebut: string;
  dateFin: string;
  motif: MotifAbsence;
  commentaire: string | null;
  createdAt: Date;
  /** Nombre de rendez-vous encore confirmés pendant l'absence (à annuler) */
  nbRendezVousImpactes: number;
}

export interface AbsenceInput {
  dateDebut: string;
  dateFin: string;
  motif: MotifAbsence;
  commentaire?: string | undefined;
}

const MOTIF_LABEL: Record<MotifAbsence, string> = { MALADIE: 'maladie', CONGES: 'congés', AUTRE: 'absence' };

const SELECT = `
  SELECT a.id, a.medecin_id AS "medecinId",
         to_char(a.date_debut, 'YYYY-MM-DD') AS "dateDebut",
         to_char(a.date_fin,   'YYYY-MM-DD') AS "dateFin",
         a.motif, a.commentaire, a.created_at AS "createdAt",
         (SELECT COUNT(*)::int FROM rendez_vous r
          WHERE r.medecin_id = a.medecin_id AND r.statut = 'CONFIRME' AND r.debut > now()
            AND (r.debut AT TIME ZONE $1)::date BETWEEN a.date_debut AND a.date_fin) AS "nbRendezVousImpactes"
  FROM absences a
`;

/** Absences d'un médecin, les plus récentes d'abord. */
export function listAbsences(medecinId: number): Promise<AbsenceDetail[]> {
  return query<AbsenceDetail>(`${SELECT} WHERE a.medecin_id = $2 ORDER BY a.date_debut DESC`, [
    env.APP_TIMEZONE,
    medecinId,
  ]);
}

async function getOwnAbsence(medecinId: number, id: number): Promise<AbsenceDetail> {
  const a = await queryOne<AbsenceDetail>(`${SELECT} WHERE a.id = $2 AND a.medecin_id = $3`, [env.APP_TIMEZONE, id, medecinId]);
  if (!a) throw notFound('Absence');
  return a;
}

/** Rendez-vous confirmés et à venir pendant la période d'une absence. */
export function findImpactedRendezVous(medecinId: number, dateDebut: string, dateFin: string): Promise<RendezVous[]> {
  return query<RendezVous>(
    `${RDV_SELECT}
     WHERE r.medecin_id = $1 AND r.statut = 'CONFIRME' AND r.debut > now()
       AND (r.debut AT TIME ZONE $4)::date BETWEEN $2::date AND $3::date
     ORDER BY r.debut`,
    [medecinId, dateDebut, dateFin, env.APP_TIMEZONE],
  );
}

/**
 * DÉCLARER UNE ABSENCE
 * Les créneaux de la période disparaissent tout de suite des réservations.
 * Les rendez-vous déjà pris ne sont PAS annulés automatiquement : ils sont renvoyés
 * pour que le médecin (ou l'admin) décide de les annuler.
 */
export async function createAbsence(medecinId: number, input: AbsenceInput) {
  if (input.dateFin < input.dateDebut) {
    throw new AppError(400, 'INVALID_RANGE', 'La date de fin doit être le même jour ou après la date de début.');
  }
  if (input.dateFin < todayLocal()) {
    throw new AppError(400, 'ABSENCE_IN_PAST', 'Une absence ne peut pas être entièrement dans le passé.');
  }
  const overlap = await queryOne(
    'SELECT 1 FROM absences WHERE medecin_id = $1 AND date_debut <= $3::date AND date_fin >= $2::date',
    [medecinId, input.dateDebut, input.dateFin],
  );
  if (overlap) {
    throw new AppError(409, 'ABSENCE_OVERLAP', 'Une absence est déjà déclarée sur une partie de cette période.');
  }

  const row = await queryOne<{ id: number }>(
    `INSERT INTO absences (medecin_id, date_debut, date_fin, motif, commentaire)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [medecinId, input.dateDebut, input.dateFin, input.motif, input.commentaire?.trim() || null],
  );
  return {
    absence: await getOwnAbsence(medecinId, row!.id),
    rendezVousImpactes: await findImpactedRendezVous(medecinId, input.dateDebut, input.dateFin),
  };
}

/**
 * MODIFIER UNE ABSENCE (dates, motif, commentaire).
 * Mêmes règles qu'à la création ; une absence déjà terminée ne se modifie plus (historique).
 * Renvoie, comme à la création, les rendez-vous encore prévus sur la nouvelle période.
 */
export async function updateAbsence(medecinId: number, id: number, input: AbsenceInput) {
  const current = await getOwnAbsence(medecinId, id);
  if (current.dateFin < todayLocal()) {
    throw new AppError(409, 'ABSENCE_PAST', 'Une absence passée ne peut plus être modifiée (historique).');
  }
  if (input.dateFin < input.dateDebut) {
    throw new AppError(400, 'INVALID_RANGE', 'La date de fin doit être le même jour ou après la date de début.');
  }
  if (input.dateFin < todayLocal()) {
    throw new AppError(400, 'ABSENCE_IN_PAST', 'Une absence ne peut pas être entièrement dans le passé.');
  }
  const overlap = await queryOne(
    'SELECT 1 FROM absences WHERE medecin_id = $1 AND id <> $4 AND date_debut <= $3::date AND date_fin >= $2::date',
    [medecinId, input.dateDebut, input.dateFin, id],
  );
  if (overlap) {
    throw new AppError(409, 'ABSENCE_OVERLAP', 'Une autre absence est déjà déclarée sur une partie de cette période.');
  }
  await query(
    'UPDATE absences SET date_debut = $3, date_fin = $4, motif = $5, commentaire = $6 WHERE id = $1 AND medecin_id = $2',
    [id, medecinId, input.dateDebut, input.dateFin, input.motif, input.commentaire?.trim() || null],
  );
  return {
    absence: await getOwnAbsence(medecinId, id),
    rendezVousImpactes: await findImpactedRendezVous(medecinId, input.dateDebut, input.dateFin),
  };
}

/** Annule d'un coup tous les rendez-vous confirmés pendant une absence. */
export async function cancelImpactedRendezVous(
  medecinId: number,
  absenceId: number,
  annulePar: 'MEDECIN' | 'ADMIN',
): Promise<{ nbAnnules: number }> {
  const absence = await getOwnAbsence(medecinId, absenceId);
  const motif = `Absence du médecin (${MOTIF_LABEL[absence.motif]})`;
  const rows = await withTransaction(async (client) => {
    const res = await client.query(
      `UPDATE rendez_vous
       SET statut = 'ANNULE', annule_par = $4, motif_annulation = $5, annule_le = now()
       WHERE medecin_id = $1 AND statut = 'CONFIRME' AND debut > now()
         AND (debut AT TIME ZONE $6)::date BETWEEN $2::date AND $3::date
       RETURNING id`,
      [medecinId, absence.dateDebut, absence.dateFin, annulePar, motif, env.APP_TIMEZONE],
    );
    return res.rowCount ?? 0;
  });
  return { nbAnnules: rows };
}

/** Supprimer une absence (ex. retour anticipé) : les créneaux redeviennent réservables. */
export async function deleteAbsence(medecinId: number, id: number): Promise<void> {
  const absence = await getOwnAbsence(medecinId, id);
  if (absence.dateFin < todayLocal()) {
    throw new AppError(409, 'ABSENCE_PAST', 'Une absence passée ne peut plus être supprimée (historique).');
  }
  await query('DELETE FROM absences WHERE id = $1 AND medecin_id = $2', [id, medecinId]);
}
