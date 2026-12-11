-- New-hire data collection via unique public link (direct hire / pre-contract details)
CREATE TABLE IF NOT EXISTS onboarding_invites (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  job_title TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | submitted | converted | cancelled
  expires_at TEXT NOT NULL,
  data_json TEXT,
  submitted_at TEXT,
  employee_id TEXT,
  created_by TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_onboarding_invites_status ON onboarding_invites(status, created_at);

CREATE TABLE IF NOT EXISTS onboarding_invite_files (
  id TEXT PRIMARY KEY,
  invite_id TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_key TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (invite_id) REFERENCES onboarding_invites(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_onboarding_invite_files_invite ON onboarding_invite_files(invite_id);

ALTER TABLE employees ADD COLUMN emergency_contact_name TEXT;
ALTER TABLE employees ADD COLUMN emergency_contact_phone TEXT;
ALTER TABLE employees ADD COLUMN emergency_contact_relation TEXT;
