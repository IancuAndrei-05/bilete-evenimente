import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { SequelizeStorage, Umzug } from 'umzug';
import { sequelize } from './sequelize.js';

export const migrations = new Umzug({
  migrations: {
    glob: ['*.sql', { cwd: path.join(import.meta.dirname, '../../migrations') }],
    resolve: ({ name, path: file }) => ({
      name,
      up: async () => sequelize.query(await readFile(file, 'utf8')),
    }),
  },
  storage: new SequelizeStorage({ sequelize }),
  logger: undefined,
});
