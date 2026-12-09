import { query, queryOne } from '../../lib/db';
import { notFound } from '../../utils/errors';

export interface Centre {
  id: number;
  nom: string;
  adresse: string;
  contact: string;
  nbMedecins: number;
  nbSpecialites: number;
}

const CENTRE_SELECT = `
  SELECT c.id, c.nom, c.adresse, c.contact,
         COUNT(m.id)::int                       AS "nbMedecins",
         COUNT(DISTINCT m.specialite_id)::int   AS "nbSpecialites"
  FROM centres c
  LEFT JOIN medecins m ON m.centre_id = c.id
`;

export function listCentres(): Promise<Centre[]> {
  return query<Centre>(`${CENTRE_SELECT} GROUP BY c.id ORDER BY c.nom`);
}

export async function getCentre(id: number): Promise<Centre> {
  const centre = await queryOne<Centre>(`${CENTRE_SELECT} WHERE c.id = $1 GROUP BY c.id`, [id]);
  if (!centre) throw notFound('Centre');
  return centre;
}

/** Spécialités ayant au moins un médecin dans ce centre (règle de l'étape 2 du parcours). */
export async function listSpecialitesOfCentre(centreId: number) {
  await getCentre(centreId);
  return query<{ id: number; nom: string; nbMedecins: number }>(
    `SELECT s.id, s.nom, COUNT(m.id)::int AS "nbMedecins"
     FROM specialites s
     JOIN medecins m ON m.specialite_id = s.id AND m.centre_id = $1
     GROUP BY s.id
     ORDER BY s.nom`,
    [centreId],
  );
}
