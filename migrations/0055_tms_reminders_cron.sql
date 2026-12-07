-- TMS Reminder & Escalation tracking + lightweight shared scheduler state
ALTER TABLE tasks ADD COLUMN reminder_sent_at TEXT;
ALTER TABLE tasks ADD COLUMN alert1_sent_at TEXT;
ALTER TABLE tasks ADD COLUMN alert2_sent_at TEXT;
ALTER TABLE tasks ADD COLUMN warning_sent_at TEXT;

CREATE INDEX IF NOT EXISTS idx_tasks_status_due ON tasks(status, due_at);

CREATE TABLE IF NOT EXISTS scheduler_runs (
  job_name TEXT PRIMARY KEY,
  last_run_at TEXT,
  last_status TEXT DEFAULT 'ok',
  last_sent_count INTEGER NOT NULL DEFAULT 0,
  last_summary TEXT
);
