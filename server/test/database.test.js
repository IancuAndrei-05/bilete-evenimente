import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sequelize } from '../src/db/sequelize.js';

const query = async (sql) => (await sequelize.query(sql))[0];
let reservationId;

beforeAll(async () => {
  const [seat] = await query('SELECT id, event_id FROM seats ORDER BY id DESC LIMIT 1');
  const [user] = await query("SELECT id FROM users WHERE email = 'user1@bilete.test'");
  [{ id: reservationId }] = await query(
    `INSERT INTO reservations (event_id, user_id, quantity, status, expires_at, confirmed_at)
     VALUES (${seat.event_id}, ${user.id}, 1, 'CONFIRMED', now() + interval '15 minutes', now()) RETURNING id`);
  await query(`UPDATE seats SET reservation_id = ${reservationId} WHERE id = ${seat.id}`);
  await query(`INSERT INTO tickets (reservation_id, seat_id) VALUES (${reservationId}, ${seat.id})`);
  await query(
    `INSERT INTO audit_log (action, entity_type, entity_id, actor_type, request_id, after_state)
     VALUES ('RESERVATION_CONFIRMED', 'RESERVATION', ${reservationId}, 'SYSTEM', gen_random_uuid(), '{}')`);
});
afterAll(() => sequelize.close());

describe('constrangerile din baza de date', () => {
  it('R1: refuza al doilea bilet valabil pe acelasi loc', async () => {
    await expect(query(
      `INSERT INTO tickets (reservation_id, seat_id)
       SELECT reservation_id, id FROM seats WHERE reservation_id = ${reservationId}`))
      .rejects.toMatchObject({ parent: { constraint: 'uq_one_valid_ticket_per_seat' } });
  });

  it('R13: jurnalul nu poate fi modificat sau sters', async () => {
    await expect(query("UPDATE audit_log SET action = 'X'")).rejects.toThrow('doar INSERT');
    await expect(query('DELETE FROM audit_log')).rejects.toThrow('doar INSERT');
  });

  it('R15: o rezervare are un singur email', async () => {
    const insert = `INSERT INTO email_messages (reservation_id, recipient) VALUES (${reservationId}, 'user1@bilete.test')`;
    await query(insert);
    await expect(query(insert)).rejects.toMatchObject({ parent: { constraint: 'email_messages_reservation_id_key' } });
  });
});
