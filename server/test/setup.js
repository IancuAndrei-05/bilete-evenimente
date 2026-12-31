import { config } from '../src/config.js';
import { migrations } from '../src/db/migrations.js';
import { seed } from '../src/db/seed.js';
import { sequelize } from '../src/db/sequelize.js';

// Porneste mereu de la o baza de test goala
export default async function setup() {
  if (!new URL(config.databaseUrl).pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL trebuie sa se termine cu _test, pentru ca baza este stearsa la fiecare rulare.');
  }
  await sequelize.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrations.up();
  await seed('parola-test');
  await sequelize.close();
}
