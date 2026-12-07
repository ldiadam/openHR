-- ATS CV Parsing & Scoring for Recruitment module
ALTER TABLE job_openings ADD COLUMN required_skills_json TEXT;
ALTER TABLE job_openings ADD COLUMN preferred_skills_json TEXT;
ALTER TABLE job_openings ADD COLUMN min_experience_years INTEGER NOT NULL DEFAULT 0;

ALTER TABLE candidates ADD COLUMN cv_text TEXT;
ALTER TABLE candidates ADD COLUMN cv_parsed_json TEXT;
ALTER TABLE candidates ADD COLUMN ats_score INTEGER;
ALTER TABLE candidates ADD COLUMN ats_breakdown_json TEXT;
ALTER TABLE candidates ADD COLUMN ats_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE candidates ADD COLUMN ats_parsed_at TEXT;

CREATE INDEX IF NOT EXISTS idx_candidates_job_ats ON candidates(job_id, ats_score DESC);
