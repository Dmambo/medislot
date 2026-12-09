import { query, queryOne } from '../../lib/db';
import { AppError, notFound } from '../../utils/errors';

export interface Horaire {
  id: number;
  medecinId: number;
  jourSemaine: number; // 1 = lundi … 7 = dimanche
  heureDebut: string; // HH:MM
  heureFin: string; // HH:MM
}

export interface HoraireInput {
  jourSemaine: number;
  heureDebut: string;
  heureFin: string;
}

const SELECT = `
  SELECT id, medecin_id AS "medecinId", jour_semaine AS "jourSemaine",
         to_char(heure_debut, 'HH24:MI') AS "heureDebut",
         to_char(heure_fin,   'HH24:MI') AS "heureFin"
  FROM horaires_medecin
`;

/** Horaires de travail d'un médecin, triés par jour puis par heure. */
export function listHoraires(medecinId: number): Promise<Horaire[]> {
  return query<Horaire>(`${SELECT} WHERE medecin_id = $1 ORDER BY jour_semaine, heure_debut`, [medecinId]);
}

/** Refuse deux plages qui se chevauchent le même jour (ex. 08:00–12:00 et 11:00–13:00). */
async function assertNoOverlap(medecinId: number, input: HoraireInput, ignoreId?: number): Promise<void> {
  if (input.heureFin <= input.heureDebut) {
    throw new AppError(400, 'INVALID_RANGE', 'L’heure de fin doit être après l’heure de début.');
  }
  const overlap = await queryOne(
    `SELECT 1 FROM horaires_medecin
     WHERE medecin_id = $1 AND jour_semaine = $2
       AND heure_debut < $4::time AND heure_fin > $3::time
       AND ($5::int IS NULL OR id <> $5)`,
    [medecinId, input.jourSemaine, input.heureDebut, input.heureFin, ignoreId ?? null],
  );
  if (overlap) {
    throw new AppError(409, 'HORAIRE_OVERLAP', 'Cette plage chevauche une plage existante ce jour-là.');
  }
}

export async function createHoraire(medecinId: number, input: HoraireInput): Promise<Horaire> {
  await assertNoOverlap(medecinId, input);
  const row = await queryOne<{ id: number }>(
    `INSERT INTO horaires_medecin (medecin_id, jour_semaine, heure_debut, heure_fin)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [medecinId, input.jourSemaine, input.heureDebut, input.heureFin],
  );
  return (await queryOne<Horaire>(`${SELECT} WHERE id = $1`, [row!.id]))!;
}

export async function updateHoraire(medecinId: number, id: number, input: HoraireInput): Promise<Horaire> {
  await getOwnHoraire(medecinId, id);
  await assertNoOverlap(medecinId, input, id);
  await query(
    'UPDATE horaires_medecin SET jour_semaine = $3, heure_debut = $4, heure_fin = $5 WHERE id = $1 AND medecin_id = $2',
    [id, medecinId, input.jourSemaine, input.heureDebut, input.heureFin],
  );
  return (await queryOne<Horaire>(`${SELECT} WHERE id = $1`, [id]))!;
}

/**
 * Supprimer une plage ne touche pas aux rendez-vous déjà pris :
 * ils restent valables, seuls les nouveaux créneaux disparaissent.
 */
export async function deleteHoraire(medecinId: number, id: number): Promise<void> {
  await getOwnHoraire(medecinId, id);
  await query('DELETE FROM horaires_medecin WHERE id = $1 AND medecin_id = $2', [id, medecinId]);
}

async function getOwnHoraire(medecinId: number, id: number): Promise<Horaire> {
  const h = await queryOne<Horaire>(`${SELECT} WHERE id = $1 AND medecin_id = $2`, [id, medecinId]);
  if (!h) throw notFound('Plage horaire');
  return h;
}
