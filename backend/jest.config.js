/** Tests d'intégration : ils utilisent une vraie base PostgreSQL (DATABASE_URL_TEST). */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  globalSetup: '<rootDir>/tests/global-setup.ts',
  setupFiles: ['<rootDir>/tests/load-env.ts'],
};
