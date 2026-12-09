/**
 * Point d'entrée pour Vercel.
 * Vercel détecte ce fichier (src/index.ts) et exécute l'application Express
 * exportée par défaut comme une Vercel Function (Fluid compute).
 * En local, on utilise src/server.ts (npm run dev).
 */
import { createApp } from './create-app';

const app = createApp();
export default app;
