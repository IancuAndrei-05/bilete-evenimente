import { useEffect, useState } from 'react';
import { get } from './api.js';

const formatDate = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'long', timeStyle: 'short' });

export function EventsPage() {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    get('/events', controller.signal)
      .then((page) => setEvents(page.items))
      .catch((problem) => { if (!controller.signal.aborted) setError(problem.message); });
    return () => controller.abort();
  }, []);

  if (error) return <p role="alert" className="error">{error}</p>;
  if (!events) return <p>Se incarca evenimentele...</p>;
  if (events.length === 0) return <p>Nu exista evenimente publicate.</p>;

  return (
    <>
      <h1>Evenimente</h1>
      <ul className="events">
        {events.map((event) => (
          <li key={event.id}>
            <h2>{event.title}</h2>
            <p>{formatDate.format(new Date(event.startsAt))}, {event.venue}</p>
            <p className="seats">{event.availableSeats} din {event.capacity} locuri libere</p>
          </li>
        ))}
      </ul>
    </>
  );
}
