-- Wave 1: People Compliance (SP1-SP3 Warnings, Training & Certifications, Medical/Benefit Plans)

CREATE TABLE IF NOT EXISTS employee_warnings (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    employee_id TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'sp1', -- verbal | sp1 | sp2 | sp3
    category TEXT NOT NULL DEFAULT 'conduct', -- attendance | conduct | performance | policy | safety | other
    title TEXT NOT NULL,
    incident_date TEXT NOT NULL,
    issued_date TEXT NOT NULL,
    expires_at TEXT,
    description TEXT,
    attachment_key TEXT,
    status TEXT NOT NULL DEFAULT 'active', -- active | expired | revoked
    issued_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_warnings_emp ON employee_warnings(employee_id, status);

CREATE TABLE IF NOT EXISTS trainings (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    title TEXT NOT NULL,
    provider TEXT,
    category TEXT DEFAULT 'technical', -- technical | leadership | safety | compliance | soft_skills
    start_date TEXT,
    end_date TEXT,
    hours REAL DEFAULT 0,
    location TEXT,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'planned', -- planned | ongoing | completed | cancelled
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS training_enrollments (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    training_id TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'enrolled', -- enrolled | completed | failed | cancelled
    score REAL,
    completed_at TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (training_id) REFERENCES trainings(id) ON DELETE CASCADE,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_training_enroll_uniq ON training_enrollments(training_id, employee_id);

CREATE TABLE IF NOT EXISTS employee_certifications (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    employee_id TEXT NOT NULL,
    name TEXT NOT NULL,
    issuing_org TEXT,
    credential_number TEXT,
    issued_date TEXT,
    expires_at TEXT,
    file_key TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_certs_emp ON employee_certifications(employee_id);

CREATE TABLE IF NOT EXISTS benefit_plans (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    name TEXT NOT NULL,
    category TEXT NOT NULL, -- matches reimbursements.category, e.g. Medical, Optical, Dental, Wellness
    annual_limit REAL NOT NULL DEFAULT 0,
    level_id TEXT, -- optional target employee_levels.id (NULL = all employees)
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Seed default common medical & wellness benefit plans (disabled or 0 cap? Active with clear customizable caps)
INSERT OR IGNORE INTO benefit_plans (id, tenant_id, name, category, annual_limit, description, is_active) VALUES
('bp-medical', 'default', 'Rawat Jalan / Kesehatan', 'Medical', 5000000, 'Plafon klaim kesehatan tahunan (Medical)', 1),
('bp-optical', 'default', 'Kacamata / Optik', 'Optical', 1500000, 'Plafon klaim kacamata / lensa tahunan (Optical)', 1);
