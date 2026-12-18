-- Built-in simple public e-signing requests (used for onboarding offer letters / contracts, zero external server)

CREATE TABLE IF NOT EXISTS simple_sign_requests (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  token TEXT NOT NULL UNIQUE,
  invite_id TEXT,
  employee_id TEXT,
  title TEXT NOT NULL,
  signer_name TEXT NOT NULL,
  signer_email TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | signed | cancelled
  original_pdf_key TEXT NOT NULL,
  original_file_name TEXT NOT NULL,
  original_sha256 TEXT,
  signed_pdf_key TEXT,
  signature_image_key TEXT,
  signed_by_name TEXT,
  signed_at TEXT,
  signer_ip TEXT,
  signer_user_agent TEXT,
  expires_at TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_simple_sign_token ON simple_sign_requests(token);
CREATE INDEX IF NOT EXISTS idx_simple_sign_invite ON simple_sign_requests(invite_id, created_at);
CREATE INDEX IF NOT EXISTS idx_simple_sign_status ON simple_sign_requests(status, created_at);
