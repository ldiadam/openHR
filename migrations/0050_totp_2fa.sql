ALTER TABLE users ADD COLUMN totp_secret TEXT;
ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN totp_backup_codes_json TEXT;
ALTER TABLE companies ADD COLUMN require_2fa_roles_json TEXT;
