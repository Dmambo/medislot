import { z } from 'zod';

/**
 * Variables d'environnement, vérifiées au démarrage.
 * Si une variable obligatoire manque, le serveur s'arrête avec un message clair.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL est obligatoire'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET est obligatoire'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:4200'),
  APP_TIMEZONE: z.string().default('Africa/Conakry'),
  /** Bucket Neon Object Storage déclaré dans neon.ts */
  STORAGE_BUCKET: z.string().default('uploads'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`✗ Configuration invalide (voir backend/.env.example) :\n${details}`);
  process.exit(1);
}

export const env = parsed.data;
