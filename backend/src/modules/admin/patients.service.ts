import bcrypt from 'bcryptjs';
import { query, queryOne } from '../../lib/db';
import { AppError, isPgError, notFound, PG_UNIQUE_VIOLATION } from '../../utils/errors';

/** Un patient vu par l'administration (jamais le mot de passe). */
export interface PatientAdmin {
  id: number;
  nom: string;
  email: string;
  telephone: string | null;
  creeLe: string;
  nbRendezVous: number;
  prochainRendezVous: string | null;
}

const PATIENT_SELECT = `
  SELECT u.id, u.nom, u.email, u.telephone, u.created_at AS "creeLe",
         (SELECT COUNT(*)::int FROM rendez_vous r WHERE r.patient_id = u.id) AS "nbRendezVous",
         (SELECT MIN(r.debut) FROM rendez_vous r
           WHERE r.patient_id = u.id AND r.statut = 'CONFIRME' AND r.debut > now()) AS "prochainRendezVous"
  FROM users u
  WHERE u.role = 'PATIENT'`;

export interface PatientInput {
  nom: string;
  email: string;
  telephone?: string | undefined;
}

/** Liste paginée, avec recherche sur le nom, l'e-mail ou le téléphone. */
export async function listPatients(f: { q?: string | undefined; page: number; pageSize: number }) {
  const q = f.q?.trim() || null;
  const filter = `AND ($1::text IS NULL OR u.nom ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%' OR u.telephone ILIKE '%' || $1 || '%')`;
  const [items, total] = await Promise.all([
    query<PatientAdmin>(`${PATIENT_SELECT} ${filter} ORDER BY u.nom LIMIT $2 OFFSET $3`, [q, f.pageSize, (f.page - 1) * f.pageSize]),
    queryOne<{ n: number }>(`SELECT COUNT(*)::int AS n FROM users u WHERE u.role = 'PATIENT' ${filter}`, [q]),
  ]);
  return { items, total: total?.n ?? 0, page: f.page, pageSize: f.pageSize };
}

export async function getPatient(id: number): Promise<PatientAdmin> {
  const p = await queryOne<PatientAdmin>(`${PATIENT_SELECT} AND u.id = $1`, [id]);
  if (!p) throw notFound('Patient');
  return p;
}

function emailTaken(err: unknown): never {
  if (isPgError(err, PG_UNIQUE_VIOLATION)) {
    throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cette adresse e-mail.');
  }
  throw err;
}

/**
 * CRÉER UN PATIENT (par exemple quelqu'un qui appelle le centre par téléphone).
 * L'admin choisit un mot de passe provisoire qu'il communique au patient.
 */
export async function createPatient(input: PatientInput & { motDePasse: string }): Promise<PatientAdmin> {
  const hash = await bcrypt.hash(input.motDePasse, 10);
  try {
    const rows = await query<{ id: number }>(
      `INSERT INTO users (email, mot_de_passe, nom, telephone, role) VALUES ($1, $2, $3, $4, 'PATIENT') RETURNING id`,
      [input.email.trim().toLowerCase(), hash, input.nom.trim(), input.telephone?.trim() || null],
    );
    return getPatient(rows[0]!.id);
  } catch (err) {
    emailTaken(err);
  }
}

export async function updatePatient(id: number, input: PatientInput): Promise<PatientAdmin> {
  await getPatient(id);
  try {
    await query('UPDATE users SET nom = $2, email = $3, telephone = $4 WHERE id = $1', [
      id,
      input.nom.trim(),
      input.email.trim().toLowerCase(),
      input.telephone?.trim() || null,
    ]);
  } catch (err) {
    emailTaken(err);
  }
  return getPatient(id);
}

/**
 * SUPPRIMER UN PATIENT : seulement s'il n'a aucun rendez-vous.
 * Sinon on garde son compte pour ne pas effacer l'historique des médecins.
 */
export async function deletePatient(id: number): Promise<void> {
  const p = await getPatient(id);
  if (p.nbRendezVous > 0) {
    throw new AppError(
      409,
      'PATIENT_HAS_HISTORY',
      `Ce patient a ${p.nbRendezVous} rendez-vous dans l’historique : on ne peut pas le supprimer. Annulez plutôt ses rendez-vous à venir.`,
    );
  }
  await query("DELETE FROM users WHERE id = $1 AND role = 'PATIENT'", [id]);
}
