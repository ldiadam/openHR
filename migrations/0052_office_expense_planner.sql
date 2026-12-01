-- Migration 0035: Monthly Office Expense Planner (recurring templates + monthly checklist)

CREATE TABLE IF NOT EXISTS office_expense_plans (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'utilities',
    vendor TEXT,
    estimated_amount REAL NOT NULL,
    due_day INTEGER NOT NULL DEFAULT 1,
    frequency TEXT NOT NULL DEFAULT 'monthly' CHECK(frequency IN ('monthly', 'quarterly', 'yearly')),
    start_month TEXT,
    payment_method TEXT NOT NULL DEFAULT 'transfer',
    notes TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS office_expense_entries (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    plan_id TEXT,
    month TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'utilities',
    vendor TEXT,
    payment_method TEXT NOT NULL DEFAULT 'transfer',
    planned_amount REAL NOT NULL,
    actual_amount REAL,
    due_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned', 'paid', 'skipped')),
    paid_at DATETIME,
    paid_by TEXT,
    reference_no TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (plan_id) REFERENCES office_expense_plans(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_oep_active ON office_expense_plans(is_active);
CREATE INDEX IF NOT EXISTS idx_oee_month ON office_expense_entries(month);
CREATE INDEX IF NOT EXISTS idx_oee_plan_month ON office_expense_entries(plan_id, month);
