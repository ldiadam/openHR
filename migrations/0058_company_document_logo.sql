-- Separate wide/full company logo for printed documents & offer letters
ALTER TABLE companies ADD COLUMN document_logo_url TEXT;
