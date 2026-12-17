-- Where's God at Work? pins table.
-- Only a rounded location, a category and a timestamp are stored. No addresses, names, or notes.
CREATE TABLE IF NOT EXISTS pins (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  lat        REAL    NOT NULL,
  lng        REAL    NOT NULL,
  category   TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_pins_created_at ON pins (created_at);
