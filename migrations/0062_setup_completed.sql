-- First-run setup wizard flag for fresh installs.
-- Existing customized installs are auto-marked completed so they are never interrupted.
ALTER TABLE companies ADD COLUMN setup_completed INTEGER NOT NULL DEFAULT 0;

UPDATE companies
SET setup_completed = 1
WHERE name != 'PT Nusantara Digital Kreasi'
   OR EXISTS (
     SELECT 1 FROM users
     WHERE email NOT IN ('admin@openhr.id', 'admin@nusantara.id', 'budi.santoso@nusantara.id')
   );
