-- Purchase Requests (Pre-spend approval requests with line items & vendor quote attachments)

CREATE TABLE IF NOT EXISTS purchase_requests (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  reference_no TEXT NOT NULL,
  employee_id TEXT NOT NULL,
  title TEXT NOT NULL,
  purpose TEXT,
  vendor_name TEXT,
  needed_by_date TEXT,
  priority TEXT NOT NULL DEFAULT 'normal', -- low | normal | high | urgent
  total_amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | purchased | cancelled
  approved_by TEXT,
  approved_at TEXT,
  rejection_reason TEXT,
  purchased_by TEXT,
  purchased_at TEXT,
  purchase_notes TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchase_request_items (
  id TEXT PRIMARY KEY,
  purchase_request_id TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Furniture & Equipment',
  quantity REAL NOT NULL DEFAULT 1,
  unit_price REAL NOT NULL DEFAULT 0,
  amount REAL NOT NULL DEFAULT 0,
  vendor_name TEXT,
  cost_centre TEXT,
  project_ref TEXT,
  remarks TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchase_request_attachments (
  id TEXT PRIMARY KEY,
  purchase_request_id TEXT NOT NULL,
  file_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  uploaded_by TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pr_tenant_status ON purchase_requests(tenant_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_pr_employee ON purchase_requests(employee_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pr_items_request ON purchase_request_items(purchase_request_id);
CREATE INDEX IF NOT EXISTS idx_pr_attachments_request ON purchase_request_attachments(purchase_request_id);
