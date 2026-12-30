CREATE TABLE angkot_room_guests (
  code TEXT NOT NULL REFERENCES angkot_duels(code) ON DELETE CASCADE,
  id TEXT NOT NULL,
  guest_hash TEXT NOT NULL,
  offer TEXT,
  answer TEXT,
  PRIMARY KEY (code,id)
);
