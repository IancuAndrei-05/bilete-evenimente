import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(import.meta.dirname, '../../.env'), quiet: true });

const { env } = process;

export const config = {
  databaseUrl: env.NODE_ENV === 'test' ? env.TEST_DATABASE_URL : env.DATABASE_URL,
  testDatabaseUrl: env.TEST_DATABASE_URL,
  port: Number(env.PORT ?? 3000),
  clientOrigin: env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  seedPassword: env.SEED_PASSWORD,
};

if (!config.databaseUrl) {
  throw new Error('Lipseste adresa bazei de date. Copiaza .env.example ca .env si completeaza-l.');
}
