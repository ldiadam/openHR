-- Persistent Application & Client Error Logs (free-tier friendly, auto-pruned)
CREATE TABLE IF NOT EXISTS error_logs (
  id TEXT PRIMARY KEY,
  request_id TEXT,
  level TEXT NOT NULL DEFAULT 'error', -- 'error' | 'warn'
  source TEXT NOT NULL DEFAULT 'server', -- 'server' | 'client' | 'background'
  method TEXT,
  path TEXT,
  status_code INTEGER,
  message TEXT NOT NULL,
  stack TEXT,
  user_id TEXT,
  user_email TEXT,
  user_agent TEXT,
  metadata_json TEXT,
  resolved INTEGER NOT NULL DEFAULT 0,
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_error_logs_created ON error_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_source_resolved ON error_logs(source, resolved, created_at DESC);
