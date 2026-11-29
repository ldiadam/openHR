-- Wave 2: Internal Social Feed & Kudos, Pulse/eNPS Surveys, Helpdesk Ticketing

CREATE TABLE IF NOT EXISTS social_posts (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    author_employee_id TEXT,
    author_user_id TEXT NOT NULL,
    post_type TEXT NOT NULL DEFAULT 'post', -- post | kudos
    kudos_recipient_id TEXT,
    kudos_badge TEXT, -- teamwork | innovation | leadership | customer_focus
    content TEXT NOT NULL,
    image_key TEXT,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (author_employee_id) REFERENCES employees(id) ON DELETE SET NULL,
    FOREIGN KEY (kudos_recipient_id) REFERENCES employees(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_social_posts_created ON social_posts(created_at);

CREATE TABLE IF NOT EXISTS social_reactions (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    reaction TEXT NOT NULL DEFAULT 'like', -- like | celebrate | love | clap
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES social_posts(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_social_react_uniq ON social_reactions(post_id, user_id);

CREATE TABLE IF NOT EXISTS social_comments (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL,
    author_employee_id TEXT,
    author_user_id TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES social_posts(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_social_comments_post ON social_comments(post_id, created_at);

CREATE TABLE IF NOT EXISTS surveys (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    title TEXT NOT NULL,
    description TEXT,
    survey_type TEXT NOT NULL DEFAULT 'poll', -- poll | enps | pulse
    options_json TEXT, -- JSON array of string options for poll, or questions for pulse
    is_anonymous INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'active', -- active | closed
    closes_at TEXT,
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS survey_votes_tracking (
    survey_id TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    voted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (survey_id, employee_id),
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS survey_responses (
    id TEXT PRIMARY KEY,
    survey_id TEXT NOT NULL,
    employee_id TEXT, -- NULL when survey.is_anonymous = 1
    selected_option TEXT,
    rating_score INTEGER, -- 0..10 for eNPS or 1..5 for pulse
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    ticket_no TEXT NOT NULL UNIQUE,
    employee_id TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'hr', -- hr | payroll | it | facilities | other
    priority TEXT NOT NULL DEFAULT 'normal', -- low | normal | high | urgent
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', -- open | in_progress | waiting_employee | resolved | closed
    assigned_to TEXT,
    sla_due_at TEXT,
    resolved_at TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_tickets_emp ON support_tickets(employee_id, status);

CREATE TABLE IF NOT EXISTS ticket_messages (
    id TEXT PRIMARY KEY,
    ticket_id TEXT NOT NULL,
    sender_user_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    message TEXT NOT NULL,
    is_internal_note INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
);
