import type { PoolClient } from 'pg';
import { NEXT_SLOT_SEARCH_DAYS, SLOT_MINUTES } from '../../config/constants';
import { env } from '../../config/env';
import { pool } from '../../lib/db';
import { addDays, todayLocal } from '../../utils/dates';

/**
 * CALCUL DES CRÉNEAUX LIBRES
 *
 * Pour un médecin et une période, un créneau est proposé seulement si :
 *  1. il est dans ses horaires de travail de ce jour de la semaine ;
 *  2. le médecin n'est pas absent ce jour-là (maladie, congés, autre) ;
 *  3. il n'est pas déjà réservé (tout statut sauf ANNULE) ;
 *  4. il n'est pas déjà passé.
 *
 * Tout est fait en une requête SQL, dans le fuseau des centres (APP_TIMEZONE).
 */
const FREE_SLOTS_SQL = `
  WITH jours AS (
    SELECT d::date AS jour
    FROM generate_series($2::date, $3::date, INTERVAL '1 day') AS d
  ),
  plages AS (                                   -- règle 1 + règle 2
    SELECT j.jour, j.jour + h.heure_debut AS debut_local, j.jour + h.heure_fin AS fin_local
    FROM jours j
    JOIN horaires_medecin h
      ON h.medecin_id = $1
     AND h.jour_semaine = EXTRACT(ISODOW FROM j.jour)
    WHERE NOT EXISTS (
      SELECT 1 FROM absences a
      WHERE a.medecin_id = $1 AND j.jour BETWEEN a.date_debut AND a.date_fin
    )
  ),
  creneaux AS (                                 -- découpage en tranches de N minutes
    SELECT DISTINCT p.jour, s AS debut_local
    FROM plages p,
         generate_series(p.debut_local,
                         p.fin_local - make_interval(mins => $4),
                         make_interval(mins => $4)) AS s
  )
  SELECT to_char(c.jour, 'YYYY-MM-DD')                        AS date,
         to_char(c.debut_local, 'HH24:MI')                    AS heure,
         (c.debut_local AT TIME ZONE $5)                      AS debut,
         ((c.debut_local + make_interval(mins => $4)) AT TIME ZONE $5) AS fin
  FROM creneaux c
  WHERE (c.debut_local AT TIME ZONE $5) > now()            -- règle 4
    AND NOT EXISTS (                                        -- règle 3
      SELECT 1 FROM rendez_vous r
      WHERE r.medecin_id = $1
        AND r.statut <> 'ANNULE'
        AND r.debut < ((c.debut_local + make_interval(mins => $4)) AT TIME ZONE $5)
        AND r.fin   > (c.debut_local AT TIME ZONE $5)
    )
  ORDER BY debut
`;

export interface Creneau {
  date: string; // AAAA-MM-JJ (heure locale)
  heure: string; // HH:MM (heure locale)
  debut: Date;
  fin: Date;
}

export interface Absence {
  id: number;
  motif: 'MALADIE' | 'CONGES' | 'AUTRE';
  dateDebut: string;
  dateFin: string;
}

type Db = Pick<PoolClient, 'query'>;

/** Créneaux libres d'un médecin entre deux dates (incluses). */
export async function findFreeSlots(
  medecinId: number,
  fromDate: string,
  toDate: string,
  db: Db = pool,
): Promise<Creneau[]> {
  const { rows } = await db.query<Creneau>(FREE_SLOTS_SQL, [
    medecinId,
    fromDate,
    toDate,
    SLOT_MINUTES,
    env.APP_TIMEZONE,
  ]);
  return rows;
}

/** Absence du médecin qui couvre cette date, s'il y en a une. */
export async function findAbsenceOn(medecinId: number, date: string, db: Db = pool): Promise<Absence | null> {
  const { rows } = await db.query<Absence>(
    `SELECT id, motif,
            to_char(date_debut, 'YYYY-MM-DD') AS "dateDebut",
            to_char(date_fin,   'YYYY-MM-DD') AS "dateFin"
     FROM absences
     WHERE medecin_id = $1 AND $2::date BETWEEN date_debut AND date_fin
     ORDER BY date_fin DESC
     LIMIT 1`,
    [medecinId, date],
  );
  return rows[0] ?? null;
}

/** Le médecin travaille-t-il ce jour de la semaine ? */
async function worksOn(medecinId: number, date: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM horaires_medecin WHERE medecin_id = $1 AND jour_semaine = EXTRACT(ISODOW FROM $2::date) LIMIT 1`,
    [medecinId, date],
  );
  return rows.length > 0;
}

/** Réponse complète pour l'écran "Choisir un créneau" d'une journée. */
export async function getDaySlots(medecinId: number, date: string) {
  const [creneaux, absence, travaille] = await Promise.all([
    findFreeSlots(medecinId, date, date),
    findAbsenceOn(medecinId, date),
    worksOn(medecinId, date),
  ]);
  return { medecinId, date, travaille, absence, dureeMinutes: SLOT_MINUTES, creneaux };
}

/** Prochain créneau libre à partir d'aujourd'hui (affiché dans la liste des médecins). */
export async function findNextFreeSlot(medecinId: number): Promise<Creneau | null> {
  const today = todayLocal();
  const slots = await findFreeSlots(medecinId, today, addDays(today, NEXT_SLOT_SEARCH_DAYS));
  return slots[0] ?? null;
}
