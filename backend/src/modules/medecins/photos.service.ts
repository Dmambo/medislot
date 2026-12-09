import { randomUUID } from 'node:crypto';
import { query, queryOne } from '../../lib/db';
import { deleteObjectQuietly, putObject, signedGetUrl } from '../../lib/storage';
import { AppError, notFound } from '../../utils/errors';

/** Formats acceptés et extension du fichier stocké. */
export const PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** Enregistre la photo d'un médecin dans Neon Object Storage (bucket "uploads"). */
export async function savePhoto(medecinId: number, body: unknown, contentType: string | undefined): Promise<void> {
  const type = (contentType ?? '').split(';')[0]!.trim().toLowerCase();
  const ext = PHOTO_TYPES[type];
  if (!ext) throw new AppError(415, 'UNSUPPORTED_FILE', 'Formats acceptés : JPEG, PNG ou WebP.');
  if (!Buffer.isBuffer(body) || body.length === 0) throw new AppError(400, 'EMPTY_FILE', 'Le fichier est vide.');

  const current = await queryOne<{ photo_key: string | null }>('SELECT photo_key FROM medecins WHERE id = $1', [medecinId]);
  if (!current) throw notFound('Médecin');

  // Nouvelle clé à chaque envoi : pas de problème de cache, l'ancienne photo est supprimée ensuite
  const key = `medecins/${medecinId}/${randomUUID()}.${ext}`;
  await putObject(key, body, type);
  await query('UPDATE medecins SET photo_key = $2 WHERE id = $1', [medecinId, key]);
  await deleteObjectQuietly(current.photo_key);
}

export async function removePhoto(medecinId: number): Promise<void> {
  const current = await queryOne<{ photo_key: string | null }>('SELECT photo_key FROM medecins WHERE id = $1', [medecinId]);
  if (!current) throw notFound('Médecin');
  await query('UPDATE medecins SET photo_key = NULL WHERE id = $1', [medecinId]);
  await deleteObjectQuietly(current.photo_key);
}

/** Lien temporaire vers la photo (utilisé par GET /api/medecins/:id/photo). */
export async function photoUrl(medecinId: number): Promise<string> {
  const row = await queryOne<{ photo_key: string | null }>('SELECT photo_key FROM medecins WHERE id = $1', [medecinId]);
  if (!row?.photo_key) throw notFound('Photo');
  return signedGetUrl(row.photo_key);
}
