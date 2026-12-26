-- 0002: password reset requests, must_reset on hosts, ad (anunciar) requests

ALTER TABLE hosts ADD COLUMN must_reset INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS password_reset_requests (
  id          TEXT PRIMARY KEY,
  username    TEXT NOT NULL,
  email       TEXT,
  phone       TEXT,
  status      TEXT NOT NULL DEFAULT 'open',  -- open | cleared | closed
  created_at  TEXT NOT NULL,
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_pwreset_status ON password_reset_requests(status);

CREATE TABLE IF NOT EXISTS ad_requests (
  id          TEXT PRIMARY KEY,
  payload     TEXT NOT NULL,                 -- JSON form body
  status      TEXT NOT NULL DEFAULT 'open',  -- open | contacted | closed
  created_at  TEXT NOT NULL,
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_ad_status ON ad_requests(status);
