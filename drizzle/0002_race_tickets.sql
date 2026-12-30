CREATE TABLE angkot_tickets (
  ticket_hash TEXT PRIMARY KEY NOT NULL,
  driver_key TEXT NOT NULL,
  route TEXT NOT NULL,
  car INTEGER NOT NULL CHECK (car BETWEEN 0 AND 11),
  issued_at INTEGER NOT NULL
);
