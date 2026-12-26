-- 0001_init.sql – Metatron D1 schema (Phase 1)
-- Map-first events app for Angola

PRAGMA foreign_keys = ON;

-- Organizers / hosts (same friction model as Tem Gelo sellers)
CREATE TABLE hosts (
  id             TEXT PRIMARY KEY,
  username       TEXT NOT NULL UNIQUE,
  email          TEXT UNIQUE,
  password_hash  TEXT NOT NULL,
  password_salt  TEXT NOT NULL,
  name           TEXT NOT NULL,
  whatsapp       TEXT,
  phone          TEXT,
  status         TEXT NOT NULL DEFAULT 'active',  -- active | banned
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE INDEX idx_hosts_status   ON hosts(status);
CREATE INDEX idx_hosts_username ON hosts(username);
CREATE INDEX idx_hosts_email    ON hosts(email) WHERE email IS NOT NULL;

CREATE TABLE sessions (
  token    TEXT PRIMARY KEY,
  host_id  TEXT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  exp      INTEGER NOT NULL                       -- unix ms
);

CREATE INDEX idx_sessions_host ON sessions(host_id);
CREATE INDEX idx_sessions_exp  ON sessions(exp);

CREATE TABLE events (
  id                TEXT PRIMARY KEY,
  host_id           TEXT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  title             TEXT NOT NULL,
  category          TEXT NOT NULL,                 -- curated list
  description       TEXT,
  lat               REAL NOT NULL,
  lng               REAL NOT NULL,
  neighborhood      TEXT,
  venue             TEXT,
  start_at          TEXT NOT NULL,                 -- ISO 8601
  end_at            TEXT NOT NULL,                 -- ISO 8601
  ticket_status     TEXT NOT NULL DEFAULT 'available',  -- available | urgent | sold_out
  late_entry        INTEGER NOT NULL DEFAULT 0,   -- 0 | 1
  flyer_url         TEXT,
  price_info        TEXT,                         -- free text / JSON later
  contact_whatsapp  TEXT,
  contact_phone     TEXT,
  hidden            INTEGER NOT NULL DEFAULT 0,   -- admin hide
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);

CREATE INDEX idx_events_host      ON events(host_id);
CREATE INDEX idx_events_category  ON events(category);
CREATE INDEX idx_events_start     ON events(start_at);
CREATE INDEX idx_events_end       ON events(end_at);
CREATE INDEX idx_events_ticket    ON events(ticket_status);
CREATE INDEX idx_events_hidden    ON events(hidden);

CREATE TABLE rsvps (
  id          TEXT PRIMARY KEY,
  event_id    TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE INDEX idx_rsvps_event ON rsvps(event_id);

CREATE TABLE promo_slots (
  id          TEXT PRIMARY KEY,
  event_id    TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  starts_at   TEXT NOT NULL,
  ends_at     TEXT NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1,
  priority    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);

CREATE INDEX idx_promo_active ON promo_slots(active, ends_at);

CREATE TABLE reports (
  id            TEXT PRIMARY KEY,
  target_type   TEXT NOT NULL,                    -- event | host
  target_id     TEXT NOT NULL,
  reason        TEXT,
  reporter_info TEXT,                             -- optional free text / JSON
  status        TEXT NOT NULL DEFAULT 'open',     -- open | resolved
  created_at    TEXT NOT NULL,
  resolved_at   TEXT
);

CREATE INDEX idx_reports_status ON reports(status);

CREATE TABLE site_meta (
  key   TEXT PRIMARY KEY,                         -- texts | images | safety
  value TEXT NOT NULL                             -- JSON
);

-- Strategy A – single-row public catalog (free-tier friendly)
CREATE TABLE catalog_cache (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  payload    TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
