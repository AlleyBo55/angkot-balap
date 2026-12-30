CREATE TABLE angkot_duels (
  code TEXT PRIMARY KEY NOT NULL,
  host_hash TEXT NOT NULL,
  guest_hash TEXT,
  offer TEXT,
  answer TEXT,
  expires_at INTEGER NOT NULL
);
