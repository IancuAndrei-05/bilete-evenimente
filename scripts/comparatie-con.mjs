// Compara trei variante de rezervare concurenta (pachetul CON).
// Rulare: npm test (pregateste baza de test), apoi npm run con:compare
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(import.meta.dirname, '../.env'), quiet: true });

const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 50 });
const ROUNDS = 40;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Refused extends Error {}   // refuz normal (409)
class SeatTaken extends Error {} // varianta B: alt utilizator a luat locul, reincercam

async function transaction(work) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const result = await work(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

// ---------- pasi comuni ----------
const lockEvent = (db, eventId) => db.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);

async function freeSeats(db, eventId, quantity, suffix = '') {
  const { rows } = await db.query(
    `SELECT id FROM seats WHERE event_id = $1 AND reservation_id IS NULL
     ORDER BY seat_no LIMIT $2 ${suffix}`, [eventId, quantity]);
  if (rows.length < quantity) throw new Refused('INSUFFICIENT_CAPACITY');
  return rows.map((row) => row.id);
}

async function saveReservation(db, eventId, userId, seatIds, ttlMs) {
  const { rows: [reservation] } = await db.query(
    `INSERT INTO reservations (event_id, user_id, quantity, created_at, expires_at)
     VALUES ($1, $2, $3, clock_timestamp(), clock_timestamp() + $4 * interval '1 ms') RETURNING id`,
    [eventId, userId, seatIds.length, ttlMs]);
  const updated = await db.query(
    'UPDATE seats SET reservation_id = $1 WHERE id = ANY($2) AND reservation_id IS NULL',
    [reservation.id, seatIds]);
  if (updated.rowCount < seatIds.length) throw new SeatTaken();
  await audit(db, 'RESERVATION_CREATED', 'RESERVATION', reservation.id, reservation.id, userId,
    null, { status: 'HELD', quantity: seatIds.length });
  return reservation.id;
}

const audit = (db, action, type, id, reservationId, actorId, before, after) => db.query(
  `INSERT INTO audit_log (action, entity_type, entity_id, reservation_id, actor_type, actor_id,
                          request_id, before_state, after_state)
   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
  [action, type, id, reservationId, actorId ? 'USER' : 'SYSTEM', actorId, randomUUID(),
    before && JSON.stringify(before), JSON.stringify(after)]);

// ---------- cele trei variante ----------
const stats = { retries: 0 };

// A. Blocare pesimista: operatiile pe acelasi eveniment trec pe rand
const holdA = (eventId, userId, quantity, ttlMs = 600000) => transaction(async (db) => {
  await lockEvent(db, eventId);
  const seats = await freeSeats(db, eventId, quantity);
  return saveReservation(db, eventId, userId, seats, ttlMs);
});

// B. Optimist: nu blocheaza la citire; daca locul s-a dat intre timp, reincearca de cel mult 5 ori
async function holdB(eventId, userId, quantity, ttlMs = 600000) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await transaction(async (db) =>
        saveReservation(db, eventId, userId, await freeSeats(db, eventId, quantity), ttlMs));
    } catch (error) {
      const deadlock = error.code === '40P01';
      if (!(error instanceof SeatTaken) && !deadlock) throw error;
      stats.retries++;
    }
  }
  throw new Refused('TOO_MANY_RETRIES');
}

// C. SKIP LOCKED: fiecare cerere ia locuri pe care nu le tine blocate alta cerere
const holdC = (eventId, userId, quantity, ttlMs = 600000) => transaction(async (db) => {
  const seats = await freeSeats(db, eventId, quantity, 'FOR UPDATE SKIP LOCKED');
  return saveReservation(db, eventId, userId, seats, ttlMs);
});

// ---------- confirmare si expirare (varianta A) ----------
const confirm = (reservationId, userId, clock = 'clock_timestamp()') => transaction(async (db) => {
  const { rows: [{ event_id: eventId }] } = await db.query(
    'SELECT event_id FROM reservations WHERE id = $1', [reservationId]);
  await lockEvent(db, eventId);
  const { rows: [now] } = await db.query(
    `SELECT status, expires_at > ${clock} AS in_time FROM reservations WHERE id = $1`, [reservationId]);
  if (now.status !== 'HELD' || !now.in_time) throw new Refused('HOLD_EXPIRED');
  await db.query(
    `UPDATE reservations SET status = 'CONFIRMED', confirmed_at = clock_timestamp() WHERE id = $1`,
    [reservationId]);
  await audit(db, 'RESERVATION_CONFIRMED', 'RESERVATION', reservationId, reservationId, userId,
    { status: 'HELD' }, { status: 'CONFIRMED' });
  const { rows: tickets } = await db.query(
    `INSERT INTO tickets (reservation_id, seat_id)
     SELECT $1, id FROM seats WHERE reservation_id = $1 RETURNING id, seat_id`, [reservationId]);
  for (const ticket of tickets) {
    await audit(db, 'TICKET_ISSUED', 'TICKET', ticket.id, reservationId, userId,
      null, { status: 'VALID', seatId: ticket.seat_id });
  }
});

const expire = (eventId) => transaction(async (db) => {
  await lockEvent(db, eventId);
  const { rows } = await db.query(
    `UPDATE reservations SET status = 'EXPIRED', closed_at = clock_timestamp()
     WHERE event_id = $1 AND status = 'HELD' AND expires_at <= clock_timestamp() RETURNING id`, [eventId]);
  for (const { id } of rows) {
    await db.query('UPDATE seats SET reservation_id = NULL WHERE reservation_id = $1', [id]);
    await audit(db, 'RESERVATION_EXPIRED', 'RESERVATION', id, id, null, { status: 'HELD' }, { status: 'EXPIRED' });
  }
  return rows.length;
});

// ---------- date de test ----------
let userIds;
async function createUsers() {
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name)
     SELECT 'con-' || g || '-' || gen_random_uuid() || '@test.local', 'x', 'Utilizator ' || g
     FROM generate_series(1, 50) g RETURNING id`);
  userIds = rows.map((row) => row.id);
}
async function createEvent(capacity) {
  const { rows: [event] } = await pool.query(
    `INSERT INTO events (organizer_id, title, venue, starts_at, capacity, status)
     VALUES ($1, 'Test CON', 'Sala', now() + interval '1 day', $2, 'PUBLISHED') RETURNING id`,
    [userIds[0], capacity]);
  await pool.query('INSERT INTO seats (event_id, seat_no) SELECT $1, g FROM generate_series(1, $2::int) g',
    [event.id, capacity]);
  return event.id;
}
const succeeded = (promise) => promise.then(() => true, (error) => {
  if (error instanceof Refused) return false;
  throw error;
});

// ---------- scenarii ----------
async function compareVariants() {
  const results = [];
  for (const [variant, hold] of [['A pesimist', holdA], ['B optimist', holdB], ['C skip locked', holdC]]) {
    for (const requests of [20, 50]) {
      stats.retries = 0;
      const sold = [], times = [];
      for (let round = 0; round < ROUNDS; round++) {
        const eventId = await createEvent(10);
        const outcomes = await Promise.all(userIds.slice(0, requests).map(async (userId) => {
          const start = performance.now();
          const ok = await succeeded(hold(eventId, userId, 1));
          times.push(performance.now() - start);
          return ok;
        }));
        const ok = outcomes.filter(Boolean).length;
        const { rows: [{ taken }] } = await pool.query(
          'SELECT count(*)::int AS taken FROM seats WHERE event_id = $1 AND reservation_id IS NOT NULL', [eventId]);
        if (taken !== ok) throw new Error(`Date inconsistente: ${taken} locuri, ${ok} rezervari`);
        sold.push(ok);
      }
      times.sort((a, b) => a - b);
      results.push({
        varianta: variant, cereri: requests, locuri: 10,
        'vandute min': Math.min(...sold), 'vandute max': Math.max(...sold),
        'p95 ms': Math.round(times[Math.floor(times.length * 0.95)]), reincercari: stats.retries,
      });
    }
  }
  console.table(results);
}

async function raceConfirmExpire(rounds = 300) {
  let confirmed = 0, expired = 0, wrong = 0;
  for (let round = 0; round < rounds; round++) {
    const eventId = await createEvent(2);
    const reservationId = await holdA(eventId, userIds[0], 2, 25);
    await sleep(15 + Math.random() * 12);
    const [didConfirm, didExpire] = await Promise.all([
      succeeded(confirm(reservationId, userIds[0])),
      (async () => { let n = 0; for (let i = 0; i < 8; i++) { n += await expire(eventId); await sleep(3); } return n; })(),
    ]);
    const { rows: [state] } = await pool.query(
      `SELECT (SELECT count(*)::int FROM tickets WHERE reservation_id = $1 AND status = 'VALID') AS tickets,
              (SELECT count(*)::int FROM seats WHERE reservation_id = $1) AS seats`, [reservationId]);
    const expected = didConfirm ? 2 : 0;
    if (Number(didConfirm) + didExpire !== 1 || state.tickets !== expected || state.seats !== expected) wrong++;
    confirmed += Number(didConfirm);
    expired += didExpire;
  }
  console.log(`Cursa confirmare/expirare: ${confirmed} confirmate, ${expired} expirate, ${wrong} incorecte`);
}

// Confirmarea porneste la timp, dar asteapta blocarea pana dupa termen
async function staleClock() {
  for (const clock of ['now()', 'clock_timestamp()']) {
    const eventId = await createEvent(1);
    const reservationId = await holdA(eventId, userIds[0], 1, 150);
    let pending;
    await transaction(async (db) => {
      await lockEvent(db, eventId);
      pending = succeeded(confirm(reservationId, userIds[0], clock));
      await sleep(300);
    });
    console.log(`Termen verificat cu ${clock}: ${await pending ? 'CONFIRMATA dupa termen (gresit)' : 'refuzata (corect)'}`);
  }
}

(async () => {
  await createUsers();
  await Promise.all(userIds.map(() => pool.query('SELECT pg_sleep(0.05)'))); // deschide conexiunile inainte
  await compareVariants();
  await raceConfirmExpire();
  await staleClock();
  await pool.end();
})().catch((error) => { console.error(error); process.exit(1); });
