import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

/**
 * Neon Object Storage (compatible S3).
 * Les identifiants sont injectés par Neon sous les noms AWS standards :
 *   AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION
 * Le SDK AWS les lit tout seul ; Neon impose seulement l'adressage "path-style".
 */
export function storageEnabled(): boolean {
  return Boolean(process.env.AWS_ENDPOINT_URL_S3 && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
}

let client: S3Client | null = null;

function s3(): S3Client {
  if (!storageEnabled()) {
    throw new AppError(503, 'STORAGE_DISABLED', 'Le stockage de fichiers n’est pas configuré sur ce serveur.');
  }
  client ??= new S3Client({ forcePathStyle: true });
  return client;
}

export async function putObject(key: string, body: Buffer, contentType: string): Promise<void> {
  await s3().send(
    new PutObjectCommand({
      Bucket: env.STORAGE_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      // Chaque nouvelle photo a une nouvelle clé : on peut la garder longtemps en cache
      CacheControl: 'private, max-age=31536000, immutable',
    }),
  );
}

/** Lien de lecture temporaire (le bucket est privé). */
export function signedGetUrl(key: string, expiresInSeconds = 3600): Promise<string> {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: env.STORAGE_BUCKET, Key: key }), { expiresIn: expiresInSeconds });
}

/** Suppression "au mieux" : une erreur de stockage ne doit pas bloquer l'action principale. */
export async function deleteObjectQuietly(key: string | null | undefined): Promise<void> {
  if (!key || !storageEnabled()) return;
  try {
    await s3().send(new DeleteObjectCommand({ Bucket: env.STORAGE_BUCKET, Key: key }));
  } catch (err) {
    console.warn(`Suppression du fichier ${key} impossible :`, (err as Error).message);
  }
}
