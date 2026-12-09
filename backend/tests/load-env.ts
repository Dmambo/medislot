/**
 * Charge backend/.env.test avant chaque fichier de test.
 * Copiez .env.test.example en .env.test (base de données DÉDIÉE aux tests).
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

const file = path.join(__dirname, '..', '.env.test');
if (existsSync(file)) process.loadEnvFile(file);
process.env.NODE_ENV = 'test';
