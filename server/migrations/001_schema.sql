-- Rezervari si bilete la evenimente - schema M1 (PostgreSQL 14+)
-- Se aplica cu: npm run db:migrate

BEGIN;

CREATE TYPE user_role          AS ENUM ('USER', 'ORGANIZER', 'ADMIN');
CREATE TYPE event_status       AS ENUM ('DRAFT', 'PUBLISHED', 'CANCELLED');
CREATE TYPE reservation_status AS ENUM ('HELD', 'CONFIRMED', 'EXPIRED', 'CANCELLED');
CREATE TYPE ticket_status      AS ENUM ('VALID', 'CANCELLED');
CREATE TYPE audit_outcome      AS ENUM ('SUCCESS', 'REFUSED');
CREATE TYPE email_status       AS ENUM ('PENDING', 'SENT', 'FAILED');

CREATE TABLE users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL,
  password_hash text NOT NULL,
  full_name     text NOT NULL,
  role          user_role NOT NULL DEFAULT 'USER',
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- Ana@x.ro si ana@x.ro sunt acelasi cont
CREATE UNIQUE INDEX uq_users_email ON users (lower(email));

CREATE TABLE events (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organizer_id bigint NOT NULL REFERENCES users (id),
  title        text NOT NULL CHECK (length(trim(title)) > 0),
  description  text NOT NULL DEFAULT '',
  venue        text NOT NULL,
  starts_at    timestamptz NOT NULL,
  capacity     integer NOT NULL CHECK (capacity BETWEEN 1 AND 10000),
  status       event_status NOT NULL DEFAULT 'DRAFT',
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_events_list ON events (status, starts_at);
CREATE INDEX ix_events_organizer ON events (organizer_id);

CREATE TABLE reservations (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id     bigint NOT NULL REFERENCES events (id),
  user_id      bigint NOT NULL REFERENCES users (id),
  quantity     integer NOT NULL CHECK (quantity BETWEEN 1 AND 6),
  status       reservation_status NOT NULL DEFAULT 'HELD',
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  confirmed_at timestamptz,
  closed_at    timestamptz,
  CHECK (expires_at > created_at),
  -- o rezervare confirmata are mereu data confirmarii; una expirata nu o are niciodata
  CHECK (status <> 'CONFIRMED' OR confirmed_at IS NOT NULL),
  CHECK (status <> 'EXPIRED'   OR confirmed_at IS NULL)
);
-- R4: cel mult o rezervare temporara activa per utilizator si eveniment
CREATE UNIQUE INDEX uq_one_active_hold ON reservations (event_id, user_id) WHERE status = 'HELD';
-- folosit de procesul de expirare
CREATE INDEX ix_reservations_expiry ON reservations (expires_at) WHERE status = 'HELD';
CREATE INDEX ix_reservations_user ON reservations (user_id, created_at DESC);

-- Un rand per loc, creat la publicarea evenimentului.
-- reservation_id este O SINGURA coloana, deci un loc nu poate apartine la doua rezervari.
CREATE TABLE seats (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id       bigint NOT NULL REFERENCES events (id),
  seat_no        integer NOT NULL CHECK (seat_no > 0),
  reservation_id bigint REFERENCES reservations (id),   -- NULL = loc liber
  UNIQUE (event_id, seat_no)
);
CREATE INDEX ix_seats_free ON seats (event_id, seat_no) WHERE reservation_id IS NULL;
CREATE INDEX ix_seats_reservation ON seats (reservation_id);

CREATE TABLE tickets (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code           uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  reservation_id bigint NOT NULL REFERENCES reservations (id),
  seat_id        bigint NOT NULL REFERENCES seats (id),
  status         ticket_status NOT NULL DEFAULT 'VALID',
  issued_at      timestamptz NOT NULL DEFAULT now(),
  cancelled_at   timestamptz,
  CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL))
);
-- R1: un loc are cel mult un bilet valabil, indiferent ce face codul aplicatiei
CREATE UNIQUE INDEX uq_one_valid_ticket_per_seat ON tickets (seat_id) WHERE status = 'VALID';
CREATE INDEX ix_tickets_reservation ON tickets (reservation_id);

-- Jurnal de audit. SUCCESS se scrie in aceeasi tranzactie cu schimbarea.
-- REFUSED se scrie separat, dupa ROLLBACK, si pastreaza codul regulii incalcate.
CREATE TABLE audit_log (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at    timestamptz NOT NULL DEFAULT clock_timestamp(),
  action         text NOT NULL,
  outcome        audit_outcome NOT NULL DEFAULT 'SUCCESS',
  reason         text,
  entity_type    text NOT NULL CHECK (entity_type IN ('USER', 'EVENT', 'RESERVATION', 'TICKET')),
  entity_id      bigint NOT NULL,
  reservation_id bigint REFERENCES reservations (id),   -- leaga biletul de rezervarea lui
  actor_type     text NOT NULL CHECK (actor_type IN ('USER', 'SYSTEM')),
  actor_id       bigint REFERENCES users (id),
  request_id     uuid NOT NULL,
  before_state   jsonb,                                 -- NULL la creare
  after_state    jsonb,                                 -- NULL doar la REFUSED
  CHECK ((outcome = 'SUCCESS') = (after_state IS NOT NULL)),
  CHECK ((outcome = 'REFUSED') = (reason IS NOT NULL)),
  -- un om are identitate; procesul automat (expirarea) nu are
  CHECK ((actor_type = 'USER') = (actor_id IS NOT NULL))
);
CREATE INDEX ix_audit_reservation ON audit_log (reservation_id, id);
CREATE INDEX ix_audit_entity ON audit_log (entity_type, entity_id, id);

-- Emailul cu biletele. Se creeaza la confirmare, in aceeasi tranzactie; trimiterea se face dupa COMMIT.
-- Daca trimiterea esueaza, biletele raman valabile (R15).
CREATE TABLE email_messages (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reservation_id bigint NOT NULL UNIQUE REFERENCES reservations (id),   -- un singur email pe rezervare
  recipient      text NOT NULL,
  status         email_status NOT NULL DEFAULT 'PENDING',
  attempts       integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  last_error     text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  sent_at        timestamptz,
  CHECK ((status = 'SENT') = (sent_at IS NOT NULL))
);
CREATE INDEX ix_email_pending ON email_messages (id) WHERE status = 'PENDING';

-- Jurnalul accepta doar adaugare
CREATE FUNCTION audit_log_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log accepta doar INSERT (operatie refuzata: %)', TG_OP;
END $$;

CREATE TRIGGER trg_audit_append_only
  BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_is_append_only();

COMMIT;
