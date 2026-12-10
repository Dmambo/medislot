import bcrypt from 'bcryptjs';
import { env } from '../../config/env';
import { query, queryOne, withTransaction } from '../../lib/db';
import { deleteObjectQuietly } from '../../lib/storage';
import { todayLocal } from '../../utils/dates';
import { AppError, isPgError, notFound, PG_UNIQUE_VIOLATION } from '../../utils/errors';
import { findAbsenceOn } from '../creneaux/creneaux.service';
import { getRendezVous, RDV_SELECT, type RendezVous, type StatutRdv } from '../rendez-vous/rendez-vous.service';

/* =====================================================================
   VUE D'ENSEMBLE
   ===================================================================== */
export async function getAdminDashboard() {
  const today = todayLocal();
  const tz = env.APP_TIMEZONE;
  const [parCentre, absents, annulations, totaux] = await Promise.all([
    query<{ id: number; nom: string; nbRendezVous: number }>(
      `SELECT c.id, c.nom,
              COUNT(r.id) FILTER (WHERE r.statut <> 'ANNULE' AND (r.debut AT TIME ZONE $2)::date = $1::date)::int AS "nbRendezVous"
       FROM centres c
       LEFT JOIN medecins m ON m.centre_id = c.id
       LEFT JOIN rendez_vous r ON r.medecin_id = m.id
       GROUP BY c.id ORDER BY "nbRendezVous" DESC, c.nom`,
      [today, tz],
    ),
    query<{ medecinId: number; nom: string; specialite: string; centre: string; motif: string; dateFin: string; nbRendezVousImpactes: number; absenceId: number }>(
      `SELECT m.id AS "medecinId", m.nom, s.nom AS specialite, c.nom AS centre,
              a.id AS "absenceId", a.motif, to_char(a.date_fin, 'YYYY-MM-DD') AS "dateFin",
              (SELECT COUNT(*)::int FROM rendez_vous r
               WHERE r.medecin_id = m.id AND r.statut = 'CONFIRME' AND r.debut > now()
                 AND (r.debut AT TIME ZONE $2)::date BETWEEN a.date_debut AND a.date_fin) AS "nbRendezVousImpactes"
       FROM absences a
       JOIN medecins m ON m.id = a.medecin_id
       JOIN specialites s ON s.id = m.specialite_id
       JOIN centres c ON c.id = m.centre_id
       WHERE $1::date BETWEEN a.date_debut AND a.date_fin
       ORDER BY m.nom`,
      [today, tz],
    ),
    query<RendezVous>(`${RDV_SELECT} WHERE r.statut = 'ANNULE' ORDER BY r.annule_le DESC NULLS LAST LIMIT 5`),
    queryOne<{ centres: number; specialites: number; medecins: number; patients: number; aVenir: number }>(
      `SELECT (SELECT COUNT(*)::int FROM centres) AS centres,
              (SELECT COUNT(*)::int FROM specialites) AS specialites,
              (SELECT COUNT(*)::int FROM medecins) AS medecins,
              (SELECT COUNT(*)::int FROM users WHERE role = 'PATIENT') AS patients,
              (SELECT COUNT(*)::int FROM rendez_vous WHERE statut = 'CONFIRME' AND debut > now()) AS "aVenir"`,
    ),
  ]);
  return {
    date: today,
    totalAujourdhui: parCentre.reduce((s, c) => s + c.nbRendezVous, 0),
    parCentre,
    absents,
    annulations,
    totaux,
  };
}

/* =====================================================================
   CENTRES
   ===================================================================== */
export interface CentreInput {
  nom: string;
  adresse: string;
  contact: string;
}

function uniqueName<T>(what: string) {
  return (err: unknown): T => {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) throw new AppError(409, 'NAME_TAKEN', `${what} existe déjà avec ce nom.`);
    throw err;
  };
}

export async function createCentre(input: CentreInput) {
  const row = await queryOne<{ id: number }>(
    'INSERT INTO centres (nom, adresse, contact) VALUES ($1, $2, $3) RETURNING id',
    [input.nom.trim(), input.adresse.trim(), input.contact.trim()],
  ).catch(uniqueName<null>('Un centre'));
  return { id: row!.id, ...input };
}

export async function updateCentre(id: number, input: CentreInput) {
  const rows = await query(
    'UPDATE centres SET nom = $2, adresse = $3, contact = $4 WHERE id = $1 RETURNING id',
    [id, input.nom.trim(), input.adresse.trim(), input.contact.trim()],
  ).catch(uniqueName<never[]>('Un centre'));
  if (!rows.length) throw notFound('Centre');
  return { id, ...input };
}

export async function deleteCentre(id: number) {
  const used = await queryOne<{ n: number }>('SELECT COUNT(*)::int AS n FROM medecins WHERE centre_id = $1', [id]);
  if (used && used.n > 0) {
    throw new AppError(409, 'IN_USE', `Ce centre a encore ${used.n} médecin(s). Réaffectez-les ou supprimez-les d’abord.`);
  }
  const rows = await query('DELETE FROM centres WHERE id = $1 RETURNING id', [id]);
  if (!rows.length) throw notFound('Centre');
}

/* =====================================================================
   SPÉCIALITÉS
   ===================================================================== */
export async function createSpecialite(nom: string) {
  const row = await queryOne<{ id: number }>('INSERT INTO specialites (nom) VALUES ($1) RETURNING id', [nom.trim()]).catch(
    uniqueName<null>('Une spécialité'),
  );
  return { id: row!.id, nom: nom.trim(), nbMedecins: 0 };
}

export async function updateSpecialite(id: number, nom: string) {
  const rows = await query('UPDATE specialites SET nom = $2 WHERE id = $1 RETURNING id', [id, nom.trim()]).catch(
    uniqueName<never[]>('Une spécialité'),
  );
  if (!rows.length) throw notFound('Spécialité');
  return { id, nom: nom.trim() };
}

export async function deleteSpecialite(id: number) {
  const used = await queryOne<{ n: number }>('SELECT COUNT(*)::int AS n FROM medecins WHERE specialite_id = $1', [id]);
  if (used && used.n > 0) {
    throw new AppError(409, 'IN_USE', `Cette spécialité est rattachée à ${used.n} médecin(s).`);
  }
  const rows = await query('DELETE FROM specialites WHERE id = $1 RETURNING id', [id]);
  if (!rows.length) throw notFound('Spécialité');
}

/* =====================================================================
   MÉDECINS (fiche + compte de connexion)
   ===================================================================== */
export interface MedecinAdmin {
  id: number;
  nom: string;
  specialite: { id: number; nom: string };
  centre: { id: number; nom: string };
  compte: { id: number; email: string; telephone: string | null } | null;
  photoVersion: string | null;
  nbRendezVousAVenir: number;
  absenceEnCours: Awaited<ReturnType<typeof findAbsenceOn>>;
}

const MEDECIN_ADMIN_SELECT = `
  SELECT m.id, m.nom,
         json_build_object('id', s.id, 'nom', s.nom) AS specialite,
         json_build_object('id', c.id, 'nom', c.nom) AS centre,
         CASE WHEN u.id IS NULL THEN NULL
              ELSE json_build_object('id', u.id, 'email', u.email, 'telephone', u.telephone) END AS compte,
         NULLIF(split_part(split_part(m.photo_key, '/', 3), '.', 1), '') AS "photoVersion",
         (SELECT COUNT(*)::int FROM rendez_vous r WHERE r.medecin_id = m.id AND r.statut = 'CONFIRME' AND r.debut > now())
           AS "nbRendezVousAVenir"
  FROM medecins m
  JOIN specialites s ON s.id = m.specialite_id
  JOIN centres c ON c.id = m.centre_id
  LEFT JOIN users u ON u.medecin_id = m.id
`;

export async function listMedecinsAdmin(filters: { centreId?: number; specialiteId?: number; q?: string }) {
  const rows = await query<Omit<MedecinAdmin, 'absenceEnCours'>>(
    `${MEDECIN_ADMIN_SELECT}
     WHERE ($1::int IS NULL OR m.centre_id = $1)
       AND ($2::int IS NULL OR m.specialite_id = $2)
       AND ($3::text IS NULL OR m.nom ILIKE '%' || $3 || '%')
     ORDER BY m.nom`,
    [filters.centreId ?? null, filters.specialiteId ?? null, filters.q?.trim() || null],
  );
  const today = todayLocal();
  return Promise.all(rows.map(async (m) => ({ ...m, absenceEnCours: await findAbsenceOn(m.id, today) })));
}

export async function getMedecinAdmin(id: number): Promise<MedecinAdmin> {
  const m = await queryOne<Omit<MedecinAdmin, 'absenceEnCours'>>(`${MEDECIN_ADMIN_SELECT} WHERE m.id = $1`, [id]);
  if (!m) throw notFound('Médecin');
  return { ...m, absenceEnCours: await findAbsenceOn(id, todayLocal()) };
}

export interface MedecinCreateInput {
  nom: string;
  specialiteId: number;
  centreId: number;
  email: string;
  telephone?: string | undefined;
  motDePasse: string;
  horairesParDefaut: boolean;
}

/**
 * Créer un médecin = sa fiche + son compte de connexion (rôle MEDECIN), dans une seule transaction.
 * Option : horaires par défaut (lun–ven 08:00–12:00 et 14:00–17:00).
 */
export async function createMedecin(input: MedecinCreateInput): Promise<MedecinAdmin> {
  const hash = await bcrypt.hash(input.motDePasse, 10);
  const id = await withTransaction(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      'INSERT INTO medecins (nom, specialite_id, centre_id) VALUES ($1, $2, $3) RETURNING id',
      [input.nom.trim(), input.specialiteId, input.centreId],
    );
    const medecinId = rows[0]!.id;
    try {
      await client.query(
        `INSERT INTO users (email, mot_de_passe, nom, telephone, role, medecin_id)
         VALUES ($1, $2, $3, $4, 'MEDECIN', $5)`,
        [input.email.trim().toLowerCase(), hash, input.nom.trim(), input.telephone?.trim() || null, medecinId],
      );
    } catch (err) {
      if (isPgError(err, PG_UNIQUE_VIOLATION)) {
        throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cette adresse e-mail.');
      }
      throw err;
    }
    if (input.horairesParDefaut) {
      await client.query(
        `INSERT INTO horaires_medecin (medecin_id, jour_semaine, heure_debut, heure_fin)
         SELECT $1::int, j, TIME '08:00', TIME '12:00' FROM generate_series(1, 5) AS j
         UNION ALL
         SELECT $1::int, j, TIME '14:00', TIME '17:00' FROM generate_series(1, 5) AS j`,
        [medecinId],
      );
    }
    return medecinId;
  });
  return getMedecinAdmin(id);
}

export async function updateMedecin(
  id: number,
  input: { nom: string; specialiteId: number; centreId: number; email: string; telephone?: string | undefined },
): Promise<MedecinAdmin> {
  await getMedecinAdmin(id);
  await withTransaction(async (client) => {
    await client.query('UPDATE medecins SET nom = $2, specialite_id = $3, centre_id = $4 WHERE id = $1', [
      id,
      input.nom.trim(),
      input.specialiteId,
      input.centreId,
    ]);
    try {
      await client.query('UPDATE users SET nom = $2, email = $3, telephone = $4 WHERE medecin_id = $1', [
        id,
        input.nom.trim(),
        input.email.trim().toLowerCase(),
        input.telephone?.trim() || null,
      ]);
    } catch (err) {
      if (isPgError(err, PG_UNIQUE_VIOLATION)) {
        throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cette adresse e-mail.');
      }
      throw err;
    }
  });
  return getMedecinAdmin(id);
}

/** Supprimer un médecin n'est possible que s'il n'a aucun rendez-vous (historique conservé). */
export async function deleteMedecin(id: number): Promise<void> {
  await getMedecinAdmin(id);
  const used = await queryOne<{ n: number }>('SELECT COUNT(*)::int AS n FROM rendez_vous WHERE medecin_id = $1', [id]);
  if (used && used.n > 0) {
    throw new AppError(409, 'IN_USE', `Ce médecin a ${used.n} rendez-vous dans l’historique : suppression impossible.`);
  }
  const row = await queryOne<{ photo_key: string | null }>('DELETE FROM medecins WHERE id = $1 RETURNING photo_key', [id]);
  await deleteObjectQuietly(row?.photo_key); // le compte est supprimé en cascade, la photo ici
}

/* =====================================================================
   RENDEZ-VOUS
   ===================================================================== */
export interface RdvFilters {
  centreId?: number | undefined;
  medecinId?: number | undefined;
  patientId?: number | undefined;
  statut?: StatutRdv | undefined;
  from?: string | undefined;
  to?: string | undefined;
  q?: string | undefined;
  page: number;
  pageSize: number;
}

export async function listRendezVousAdmin(f: RdvFilters) {
  const where = `
    WHERE ($1::int IS NULL OR c.id = $1)
      AND ($2::int IS NULL OR m.id = $2)
      AND ($3::statut_rdv IS NULL OR r.statut = $3)
      AND ($4::date IS NULL OR (r.debut AT TIME ZONE $7)::date >= $4)
      AND ($5::date IS NULL OR (r.debut AT TIME ZONE $7)::date <= $5)
      AND ($6::text IS NULL OR u.nom ILIKE '%' || $6 || '%')
      AND ($8::int IS NULL OR r.patient_id = $8)`;
  const params = [f.centreId ?? null, f.medecinId ?? null, f.statut ?? null, f.from ?? null, f.to ?? null, f.q?.trim() || null, env.APP_TIMEZONE, f.patientId ?? null];
  const [items, total] = await Promise.all([
    query<RendezVous>(`${RDV_SELECT} ${where} ORDER BY r.debut DESC LIMIT $9 OFFSET $10`, [
      ...params,
      f.pageSize,
      (f.page - 1) * f.pageSize,
    ]),
    queryOne<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM rendez_vous r
       JOIN medecins m ON m.id = r.medecin_id JOIN centres c ON c.id = m.centre_id JOIN users u ON u.id = r.patient_id ${where}`,
      params,
    ),
  ]);
  return { items, total: total?.n ?? 0, page: f.page, pageSize: f.pageSize };
}

export async function cancelByAdmin(id: number, motif: string): Promise<RendezVous> {
  const rdv = await queryOne<{ statut: string; debut: Date }>('SELECT statut, debut FROM rendez_vous WHERE id = $1', [id]);
  if (!rdv) throw notFound('Rendez-vous');
  if (rdv.statut !== 'CONFIRME') throw new AppError(409, 'NOT_CANCELLABLE', 'Ce rendez-vous ne peut plus être annulé.');
  if (rdv.debut.getTime() <= Date.now()) throw new AppError(409, 'ALREADY_STARTED', 'Un rendez-vous commencé ne peut plus être annulé.');
  await query(
    `UPDATE rendez_vous SET statut = 'ANNULE', annule_par = 'ADMIN', motif_annulation = $2, annule_le = now() WHERE id = $1`,
    [id, motif.trim()],
  );
  return getRendezVous(id);
}
