-- Pslscale's own D1 schema. One add-only migration: tables are created IF NOT
-- EXISTS and never altered. The usage-counter cleanup is a manual operation
-- run by the owner, never an automatic trigger. The site's four tables come
-- from the approved backend contract; shipsite_contact_messages and
-- shipsite_events are the platform's shared tables, applied verbatim.

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  expires_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions (account_id);

CREATE TABLE IF NOT EXISTS usage_counters (
  id TEXT PRIMARY KEY,
  subject_hash TEXT,
  kind TEXT,
  period TEXT,
  count INTEGER
);
CREATE INDEX IF NOT EXISTS idx_usage_subject_period ON usage_counters (subject_hash, kind, period);

CREATE TABLE IF NOT EXISTS entitlements (
  account_id TEXT PRIMARY KEY,
  tier TEXT,
  deep_reports_remaining INTEGER,
  renews_at INTEGER
);

CREATE TABLE IF NOT EXISTS deep_reports (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  measurements TEXT,
  score REAL,
  tier_label TEXT,
  report_text TEXT,
  created_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_reports_account ON deep_reports (account_id, created_at);

-- The platform's contact table, its fixed schema verbatim.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);

-- Events: browser rows carry an "evs_" id, Worker-written funnel events an
-- "evt_" one; sid is stored only in session mode, never in aggregate.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT,
  path TEXT,
  props TEXT,
  occurred_at TEXT,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at);
