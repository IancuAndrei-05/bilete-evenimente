import pg from 'pg';
import { config } from '../config.js';

for (const address of [config.databaseUrl, config.testDatabaseUrl].filter(Boolean)) {
  const url = new URL(address);
  const name = url.pathname.slice(1);
  url.pathname = '/postgres';
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (rowCount === 0) await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
  console.log(rowCount === 0 ? `Baza ${name} a fost creata` : `Baza ${name} exista deja`);
  await client.end();
}
