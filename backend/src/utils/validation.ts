import { z } from 'zod';
import { isValidDateString } from './dates';

/** Identifiant numérique dans l'URL : /centres/:id */
export const idParam = z.object({ id: z.coerce.number().int().positive() });

/** Date AAAA-MM-JJ */
export const dateString = z
  .string()
  .refine(isValidDateString, { message: 'Date attendue au format AAAA-MM-JJ.' });

/** Identifiant numérique optionnel dans la query string : ?centreId=1 */
export const optionalId = z.coerce.number().int().positive().optional();
