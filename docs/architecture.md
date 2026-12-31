# Arhitectura

## Schita de arhitectura

![Schita de arhitectura](./img/arhitectura.png)

Interfata nu decide nimic: ea doar afiseaza ce raspunde serverul. Procesul de expirare foloseste aceleasi servicii ca API-ul, deci aceeasi blocare si acelasi jurnal.

### Serviciul extern: emailul simulat

Dupa confirmare, serverul trimite biletele printr-un simulator local, separat de aplicatie. Nu pleaca niciun email real.

| Element | Contract |
| --- | --- |
| Cerere | `POST /messages` cu `to`, `subject`, `text` si antetul `Idempotency-Key` |
| Succes | 202 cu `messageId`; aceeasi cheie intoarce acelasi mesaj |
| Eroare | 503 in modul `error`; raspuns dupa 10 secunde in modul `slow` |
| Aplicatia | Asteapta cel mult 2 secunde si incearca de cel mult 3 ori |

Confirmarea salveaza emailul cu starea `PENDING` in aceeasi tranzactie, iar trimiterea se face dupa COMMIT. Asa, un serviciu de email lent nu tine evenimentul blocat.

### Securitate de baza

- Parolele se salveaza doar ca hash bcrypt si nu apar in raspunsuri, loguri sau audit.
- Tokenul JWT expira dupa o ora si se trimite in antetul `Authorization`.
- CORS accepta doar adresa interfetei, setata in `.env`.
- Interogarile sunt parametrizate, iar erorile interne nu ajung la utilizator.

## Schema bazei de date

![Schema bazei de date](./img/schema.png)

La publicare, sistemul creeaza cate un rand in `seats` pentru fiecare loc. Un loc liber are `reservation_id` NULL. Diagrama omite legatura `audit_log.actor_id` catre `users`. Scriptul complet este in `server/migrations/001_schema.sql`.

Constrangerile care apara regulile critice chiar daca aplicatia greseste:

| Constrangere | Ce garanteaza |
| --- | --- |
| `seats.reservation_id` este o singura coloana | Un loc apartine cel mult unei rezervari |
| `uq_one_valid_ticket_per_seat` | R1: un singur bilet `VALID` pe loc |
| `uq_one_active_hold` | R4: o singura rezervare `HELD` per utilizator si eveniment |
| `CHECK` pe `reservations` | Cantitate 1-6; o rezervare expirata nu poate avea data de confirmare |
| `trg_audit_append_only` | Jurnalul refuza UPDATE, DELETE si TRUNCATE |
| email\_messages.reservation\_id este unic | R15: un singur email pe rezervare |

Biletele anulate raman in tabel cu starea `CANCELLED`, deci acelasi loc poate avea mai multe bilete in timp, dar numai unul valabil.

## API

API-ul are 23 de operatii REST sub `/api/v1`, cu JSON si autentificare prin token JWT. Contractul complet, cu toate campurile, este in `docs/openapi.yaml`.

| Metoda si ruta | Scop | Acces |
| --- | --- | --- |
| `POST /auth/register` | Creeaza cont | Public |
| `POST /auth/login` | Intoarce tokenul | Public |
| `GET /auth/me` | Utilizatorul curent | Autentificat |
| `GET /events` | Lista evenimentelor publicate, cu filtrare, ordonare si paginare | Public |
| `GET /events/{eventId}` | Detalii si locuri libere | Public |
| `POST /events` | Creeaza eveniment `DRAFT` | Organizator |
| `PATCH /events/{eventId}` | Modifica evenimentul | Organizator proprietar |
| `POST /events/{eventId}/publish` | Publica si genereaza locurile | Organizator proprietar |
| `POST /events/{eventId}/cancel` | Anuleaza evenimentul | Organizator proprietar |
| `GET /events/{eventId}/tickets` | Biletele evenimentului | Organizator proprietar |
| `GET /me/events` | Evenimentele create de mine | Organizator |
| `POST /events/{eventId}/reservations` | Rezerva temporar locuri | Autentificat |
| `GET /me/reservations` | Rezervarile mele | Autentificat |
| `GET /reservations/{reservationId}` | O rezervare | Proprietar |
| `POST /reservations/{reservationId}/confirm` | Confirma si emite bilete | Proprietar |
| `POST /reservations/{reservationId}/cancel` | Anuleaza rezervarea | Proprietar |
| `GET /me/tickets` | Biletele mele | Autentificat |
| `GET /tickets/{ticketId}` | Un bilet | Proprietar |
| `POST /tickets/{ticketId}/cancel` | Anuleaza un bilet | Proprietar |
| `GET /admin/users` | Lista utilizatorilor | Administrator |
| `PATCH /admin/users/{userId}/role` | Schimba rolul | Administrator |
| `GET /admin/audit` | Jurnalul de audit, cu filtru pe eveniment | Administrator |
| `GET /admin/tickets/{ticketId}/history` | Reconstructia unui bilet | Administrator |

Administratorul are acces la operatiile organizatorului pentru orice eveniment si poate citi orice rezervare sau bilet.

Toate erorile au aceeasi forma: `error.code`, `error.message` si `requestId`.

| HTTP | Coduri | Cand apare |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Date lipsa sau invalide |
| 401 | `UNAUTHENTICATED` | Token lipsa, expirat sau parola gresita |
| 403 | `FORBIDDEN` | Rolul nu permite operatia |
| 404 | `NOT_FOUND` | Resursa nu exista sau este a altui utilizator |
| 409 | `INSUFFICIENT_CAPACITY`, `ACTIVE_HOLD_EXISTS`, TICKET\_LIMIT\_REACHED, `HOLD_EXPIRED`, `EVENT_NOT_BOOKABLE`, CANCELLATION\_CLOSED, `INVALID_STATE`, `EMAIL_TAKEN` | Cererea este corecta, dar incalca o regula |
