/**
 * Point d'entrée pour Vercel.
 * Vercel cherche un fichier (ici src/index.ts) qui importe directement "express"
 * et qui exporte l'application. Il l'exécute comme une Vercel Function (Fluid compute).
 * Le projet est en CommonJS ("type": "commonjs") : on exporte avec `export = app`,
 * ce que TypeScript traduit en `module.exports = app`.
 * En local, on utilise src/server.ts (npm run dev).
 */
import express from 'express';
import { createApp } from './create-app';

const app = express();
app.use(createApp()); // toute l'API MediSlot, montée à la racine

export = app;
