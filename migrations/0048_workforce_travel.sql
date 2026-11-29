-- Wave 3: Workforce Scheduling, Kiosk PIN, Project Timesheets & Business Travel (SPPD)

ALTER TABLE employees ADD COLUMN kiosk_pin TEXT;
ALTER TABLE branches ADD COLUMN kiosk_enabled INTEGER DEFAULT 1;

CREATE TABLE IF NOT EXISTS shift_swap_requests (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  requester_id TEXT NOT NULL,
  target_employee_id TEXT NOT NULL,
  requester_date TEXT NOT NULL,
  target_date TEXT NOT NULL,
  reason TEXT,
  target_status TEXT NOT NULL DEFAULT 'pending',
  hr_status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (requester_id) REFERENCES employees(id) ON DELETE CASCADE,
  FOREIGN KEY (target_employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS timesheet_projects (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  client_name TEXT,
  hourly_rate INTEGER NOT NULL DEFAULT 0,
  budget_hours REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS timesheet_entries (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  employee_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  work_date TEXT NOT NULL,
  hours REAL NOT NULL,
  billable INTEGER NOT NULL DEFAULT 1,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'submitted',
  approved_by TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES timesheet_projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_timesheet_entries_emp_date ON timesheet_entries(employee_id, work_date);

CREATE TABLE IF NOT EXISTS travel_requests (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  employee_id TEXT NOT NULL,
  sppd_number TEXT NOT NULL UNIQUE,
  destination TEXT NOT NULL,
  purpose TEXT NOT NULL,
  departure_date TEXT NOT NULL,
  return_date TEXT NOT NULL,
  days_count INTEGER NOT NULL DEFAULT 1,
  per_diem_rate INTEGER NOT NULL DEFAULT 0,
  per_diem_total INTEGER NOT NULL DEFAULT 0,
  estimated_budget INTEGER NOT NULL DEFAULT 0,
  actual_expense INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_by TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS travel_expenses (
  id TEXT PRIMARY KEY,
  travel_id TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  amount INTEGER NOT NULL DEFAULT 0,
  expense_date TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (travel_id) REFERENCES travel_requests(id) ON DELETE CASCADE
);
