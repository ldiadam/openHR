-- Saved company-wide Offer Letter template so HR does not need to retype custom terms
CREATE TABLE IF NOT EXISTS offer_letter_templates (
  tenant_id TEXT PRIMARY KEY DEFAULT 'default',
  template_json TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
