import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { sequelize } from './sequelize.js';

const EVENTS = [
  ['Concert rock in parc', 'Parcul Tineretului', 100],
  ['Seara de stand-up', 'Casa de Cultura', 100],
  ['Conferinta de securitate', 'Aula Magna', 100],
  ['Festival de film studentesc', 'Cinema Central', 100],
  ['Targ de cariere IT', 'Sala Polivalenta', 100],
  ['Atelier foto cu locuri putine', 'Sala 2', 10],
];

export async function seed(password) {
  const passwordHash = await bcrypt.hash(password, 10);
  await sequelize.transaction(async (transaction) => {
    const run = (sql, bind = []) => sequelize.query(sql, { bind, transaction });

    const [[{ count }]] = await run('SELECT count(*)::int AS count FROM users');
    if (count > 0) throw new Error('Baza contine deja date. Seed-ul ruleaza doar pe o baza goala.');

    await run(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES
         ('admin@bilete.test', $1, 'Administrator', 'ADMIN'),
         ('organizator1@bilete.test', $1, 'Organizator 1', 'ORGANIZER'),
         ('organizator2@bilete.test', $1, 'Organizator 2', 'ORGANIZER')`, [passwordHash]);
    await run(
      `INSERT INTO users (email, password_hash, full_name)
       SELECT 'user' || n || '@bilete.test', $1, 'Utilizator ' || n FROM generate_series(1, 200) n`,
      [passwordHash]);

    for (const [index, [title, venue, capacity]] of EVENTS.entries()) {
      const [[event]] = await run(
        `INSERT INTO events (organizer_id, title, venue, starts_at, capacity, status)
         SELECT id, $2, $3, date_trunc('day', now()) + $4 * interval '1 day' + interval '17 hours', $5, 'PUBLISHED'
         FROM users WHERE email = $1 RETURNING id`,
        [`organizator${(index % 2) + 1}@bilete.test`, title, venue, 30 + index * 7, capacity]);
      await run('INSERT INTO seats (event_id, seat_no) SELECT $1, n FROM generate_series(1, $2::int) n',
        [event.id, capacity]);
    }
  });
}

if (process.argv[1] === import.meta.filename) {
  if (!config.seedPassword) throw new Error('Completeaza SEED_PASSWORD in .env');
  await seed(config.seedPassword);
  console.log(`Date adaugate: 203 utilizatori si ${EVENTS.length} evenimente`);
  await sequelize.close();
}
