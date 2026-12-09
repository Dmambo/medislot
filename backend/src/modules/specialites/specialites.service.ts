import { query } from '../../lib/db';

export function listSpecialites() {
  return query<{ id: number; nom: string; nbMedecins: number }>(
    `SELECT s.id, s.nom, COUNT(m.id)::int AS "nbMedecins"
     FROM specialites s
     LEFT JOIN medecins m ON m.specialite_id = s.id
     GROUP BY s.id
     ORDER BY s.nom`,
  );
}
