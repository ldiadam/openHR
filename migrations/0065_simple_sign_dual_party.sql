-- Add Director / Manager (Company) counter-signer fields to simple_sign_requests

ALTER TABLE simple_sign_requests ADD COLUMN company_token TEXT;
ALTER TABLE simple_sign_requests ADD COLUMN company_signer_name TEXT;
ALTER TABLE simple_sign_requests ADD COLUMN company_signer_title TEXT;
ALTER TABLE simple_sign_requests ADD COLUMN company_signer_email TEXT;
ALTER TABLE simple_sign_requests ADD COLUMN company_signed_by_name TEXT;
ALTER TABLE simple_sign_requests ADD COLUMN company_signed_at TEXT;
ALTER TABLE simple_sign_requests ADD COLUMN company_signature_key TEXT;
ALTER TABLE simple_sign_requests ADD COLUMN company_signer_ip TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_simple_sign_company_token ON simple_sign_requests(company_token);
