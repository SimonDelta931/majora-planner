-- Base del database del negozio (SQLite; gli stessi campi valgono per PostgreSQL).
CREATE TABLE IF NOT EXISTS records (
  collection TEXT NOT NULL,          -- progetti | preventivi | catalogo
  id         TEXT NOT NULL,
  updated    TEXT NOT NULL,          -- ISO 8601: vince la modifica più recente
  deleted    INTEGER NOT NULL DEFAULT 0,
  device     TEXT,
  data       TEXT,                   -- JSON
  PRIMARY KEY (collection, id)
);
CREATE TABLE IF NOT EXISTS richieste (
  id      TEXT PRIMARY KEY,
  created TEXT NOT NULL,
  data    TEXT NOT NULL              -- JSON: name, note, rooms
);
