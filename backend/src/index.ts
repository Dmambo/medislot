/**
 * Point d'entrée pour Vercel.
 * Vercel détecte ce fichier (src/index.ts) et exécute l'application Express
 * comme une Vercel Function (Fluid compute).
 * Le projet est en CommonJS ("type": "commonjs") : Vercel attend donc
 * `module.exports = app`, que TypeScript écrit avec `export = app`.
 * En local, on utilise src/server.ts (npm run dev).
 */
import { createApp } from './create-app';

const app = createApp();

export = app;
