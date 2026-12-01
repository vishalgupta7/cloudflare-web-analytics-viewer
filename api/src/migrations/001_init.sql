CREATE TABLE IF NOT EXISTS pageview_groups (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  bucket_minute   TEXT NOT NULL,
  request_host    TEXT NOT NULL DEFAULT '',
  request_path    TEXT NOT NULL DEFAULT '',
  country_name    TEXT NOT NULL DEFAULT '',
  device_type     TEXT NOT NULL DEFAULT '',
  referer_host    TEXT NOT NULL DEFAULT '',
  browser_name    TEXT,
  os_name         TEXT,
  is_bot          INTEGER NOT NULL DEFAULT 0,
  pageviews       INTEGER NOT NULL DEFAULT 0,
  visits          INTEGER NOT NULL DEFAULT 0,
  inserted_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- The original unique index on this table was dropped and superseded in
-- 002_add_extended_dimensions.sql -- do not recreate it here, since the data
-- picks up more grouping dimensions over time and the old narrower index
-- would then genuinely collide with real rows instead of being a no-op.

CREATE INDEX IF NOT EXISTS idx_pageview_groups_bucket ON pageview_groups (bucket_minute);

CREATE TABLE IF NOT EXISTS sync_state (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at    TEXT NOT NULL,
  finished_at   TEXT,
  window_from   TEXT,
  window_to     TEXT,
  rows_upserted INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'running',
  error         TEXT
);
