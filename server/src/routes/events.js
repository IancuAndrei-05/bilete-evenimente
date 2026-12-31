import { Router } from 'express';
import { Event, Seat } from '../models/event.js';

const PAGE_SIZE = 20;

export const eventRoutes = Router();

// M1: prima pagina. Cautarea, ordonarea si paginarea se adauga in M2.
eventRoutes.get('/events', async (req, res) => {
  const { rows, count } = await Event.findAndCountAll({
    where: { status: 'PUBLISHED' },
    order: [['startsAt', 'ASC'], ['id', 'ASC']],
    limit: PAGE_SIZE,
  });
  const free = await Seat.count({
    where: { eventId: rows.map((event) => event.id), reservationId: null },
    group: ['eventId'],
  });
  const freeByEvent = new Map(free.map((row) => [String(row.eventId ?? row.event_id), row.count]));

  res.json({
    items: rows.map((event) => ({
      id: Number(event.id),
      organizerId: Number(event.organizerId),
      title: event.title,
      description: event.description,
      venue: event.venue,
      startsAt: event.startsAt,
      capacity: event.capacity,
      availableSeats: Number(freeByEvent.get(String(event.id)) ?? 0),
      status: event.status,
    })),
    page: 1,
    pageSize: PAGE_SIZE,
    total: count,
  });
});
