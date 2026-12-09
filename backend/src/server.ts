import { createApp } from './create-app';
import { env } from './config/env';
import { pool } from './lib/db';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`✓ API MediSlot démarrée sur http://localhost:${env.PORT}/api`);
});

// Arrêt propre (Ctrl+C, redémarrage de l'hébergeur)
function shutdown() {
  server.close(() => {
    void pool.end().then(() => process.exit(0));
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
