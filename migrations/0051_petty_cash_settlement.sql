-- Migration 0034: petty cash balance settlement (returned vs carry-forward)

ALTER TABLE petty_cash_requests ADD COLUMN carry_forward_from_id TEXT;
ALTER TABLE petty_cash_requests ADD COLUMN carry_forward_amount REAL NOT NULL DEFAULT 0;
ALTER TABLE petty_cash_requests ADD COLUMN settlement_type TEXT CHECK(settlement_type IN ('none', 'returned', 'carry_forward', 'reimbursed'));
ALTER TABLE petty_cash_requests ADD COLUMN settled_at DATETIME;
ALTER TABLE petty_cash_requests ADD COLUMN settled_by TEXT;
ALTER TABLE petty_cash_requests ADD COLUMN settlement_note TEXT;
ALTER TABLE petty_cash_requests ADD COLUMN carried_to_request_id TEXT;
