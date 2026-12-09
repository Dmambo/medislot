import { query, queryOne } from '../../lib/db';
import { todayLocal } from '../../utils/dates';
import { notFound } from '../../utils/errors';
import { findAbsenceOn, findNextFreeSlot, type Absence, type Creneau } from '../creneaux/creneaux.service';

export interface Medecin {
  id: number;
  nom: string;
  specialite: { id: number; nom: string };
  centre: { id: number; nom: string };
  /** Identifiant de la version de la photo (null = pas de photo) */
  photoVersion: string | null;
}

export interface MedecinAvecDispo extends Medecin {
  absenceEnCours: Absence | null;
  prochainCreneau: Creneau | null;
}

const MEDECIN_SELECT = `
  SELECT m.id, m.nom,
         json_build_object('id', s.id, 'nom', s.nom) AS specialite,
         json_build_object('id', c.id, 'nom', c.nom) AS centre,
         NULLIF(split_part(split_part(m.photo_key, '/', 3), '.', 1), '') AS "photoVersion"
  FROM medecins m
  JOIN specialites s ON s.id = m.specialite_id
  JOIN centres c     ON c.id = m.centre_id
`;

/** Liste des médecins, filtrable par centre et/ou spécialité. */
export function listMedecins(filters: { centreId?: number; specialiteId?: number }): Promise<Medecin[]> {
  return query<Medecin>(
    `${MEDECIN_SELECT}
     WHERE ($1::int IS NULL OR m.centre_id = $1)
       AND ($2::int IS NULL OR m.specialite_id = $2)
     ORDER BY m.nom`,
    [filters.centreId ?? null, filters.specialiteId ?? null],
  );
}

/** Même liste, avec pour chacun : absence en cours + prochain créneau libre. */
export async function listMedecinsAvecDispo(filters: {
  centreId?: number;
  specialiteId?: number;
}): Promise<MedecinAvecDispo[]> {
  const medecins = await listMedecins(filters);
  const today = todayLocal();
  return Promise.all(
    medecins.map(async (m) => ({
      ...m,
      absenceEnCours: await findAbsenceOn(m.id, today),
      prochainCreneau: await findNextFreeSlot(m.id),
    })),
  );
}

export async function getMedecin(id: number): Promise<Medecin> {
  const medecin = await queryOne<Medecin>(`${MEDECIN_SELECT} WHERE m.id = $1`, [id]);
  if (!medecin) throw notFound('Médecin');
  return medecin;
}
