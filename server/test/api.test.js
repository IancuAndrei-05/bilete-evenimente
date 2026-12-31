import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { sequelize } from '../src/db/sequelize.js';

const api = request(createApp());
afterAll(() => sequelize.close());

describe('API', () => {
  it('raspunde ca functioneaza', async () => {
    const res = await api.get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('intoarce 503 cand baza de date nu raspunde', async () => {
    vi.spyOn(sequelize, 'authenticate').mockRejectedValueOnce(new Error('oprita'));
    const res = await api.get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });

  it('listeaza evenimentele publicate, in ordinea datei, cu locurile libere', async () => {
    const res = await api.get('/api/v1/events');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(6);
    expect(res.body.items[0]).toMatchObject({ title: 'Concert rock in parc', capacity: 100, availableSeats: 100 });
    const dates = res.body.items.map((event) => event.startsAt);
    expect(dates).toEqual([...dates].sort());
  });

  it('are aceeasi forma de eroare pentru rute inexistente si JSON gresit', async () => {
    const missing = await api.get('/api/v1/nu-exista');
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ error: { code: 'NOT_FOUND' }, requestId: expect.any(String) });

    const invalid = await api.post('/api/v1/events').type('json').send('{gresit');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });
});
