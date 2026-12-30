CREATE TABLE IF NOT EXISTS angkot_radio (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  song_order TEXT NOT NULL,
  playlist TEXT NOT NULL
);
