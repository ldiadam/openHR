import { Bindings } from '../types';
import { hashPassword } from '../middleware/auth';

export const DEMO_COMPANY_ID = 'comp-acme-demo';
export const DEMO_PASSWORD = 'demo1234';

/**
 * Triple-check guard: demo purge/reset may ONLY run on the dedicated demo worker.
 */
export function isDemoEnv(env: Bindings): boolean {
  return env.DEMO_MODE === 'true' && env.ENVIRONMENT === 'demo';
}

function getJakartaDateString(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function prevMonthRange(isoDate: string, monthsAgo: number): { ym: string; start: string; end: string; pay: string; label: string } {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - monthsAgo);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return {
    ym: `${y}-${mm}`,
    start: `${y}-${mm}-01`,
    end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
    pay: `${y}-${mm}-${String(Math.min(28, lastDay)).padStart(2, '0')}`,
    label: `${monthNames[m - 1]} ${y}`,
  };
}

/**
 * Purges all uploaded demo files in R2 and resets D1 back to a full-showcase
 * generic international company ("Acme Global Technologies Ltd.").
 */
export async function resetDemoDatabase(env: Bindings): Promise<{
  ok: boolean;
  r2Deleted: number;
  resetDate: string;
}> {
  if (!isDemoEnv(env)) {
    throw new Error('Demo reset refused outside demo environment.');
  }

  // 1. Purge R2 demo bucket objects
  let r2Deleted = 0;
  if (env.R2) {
    let cursor: string | undefined;
    do {
      const listed = await env.R2.list({ cursor, limit: 500 });
      if (listed.objects.length > 0) {
        const keys = listed.objects.map((o) => o.key);
        await env.R2.delete(keys);
        r2Deleted += keys.length;
      }
      cursor = listed.truncated ? listed.cursor : undefined;
    } while (cursor);
  }

  // 2. Clear mutable tables in foreign-key-safe order
  const tablesToClear = [
    'task_attachments',
    'task_activities',
    'tasks',
    'signing_signers',
    'signing_requests',
    'signed_documents',
    'petty_cash_receipts',
    'petty_cash_expenses',
    'petty_cash_requests',
    'office_expense_entries',
    'office_expense_plans',
    'reimbursements',
    'overtime_requests',
    'leave_requests',
    'leave_balances',
    'attendance_exceptions',
    'attendance',
    'payroll_items',
    'payroll_runs',
    'announcement_reads',
    'announcements',
    'ticket_messages',
    'support_tickets',
    'survey_responses',
    'survey_voters',
    'surveys',
    'social_comments',
    'social_likes',
    'social_posts',
    'asset_assignments',
    'company_assets',
    'training_enrollments',
    'trainings',
    'disciplinary_records',
    'benefit_claims',
    'benefit_plans',
    'performance_reviews',
    'performance_goals',
    'review_cycles',
    'travel_requests',
    'timesheet_entries',
    'timesheet_projects',
    'shift_swap_requests',
    'employee_rosters',
    'offboarding_tasks',
    'offboarding_cases',
    'onboarding_tasks',
    'candidates',
    'job_openings',
    'employee_documents',
    'refresh_sessions',
    'password_resets',
    'invitations',
    'audit_logs',
    'error_logs',
    'outbound_webhook_deliveries',
    'outbound_webhooks',
    'departments',
    'branches',
    'shift_patterns',
  ];

  await env.DB.prepare('PRAGMA foreign_keys = OFF;').run().catch(() => {});
  for (const tbl of tablesToClear) {
    await env.DB.prepare(`DELETE FROM ${tbl}`).run().catch(() => {});
  }
  // Keep seeded demo users/employees/company rows intact during reset so
  // concurrent logins at midnight never hit an empty `users` table.
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM users WHERE id NOT LIKE 'usr-demo-%'`),
    env.DB.prepare(`DELETE FROM employees WHERE id NOT LIKE 'emp-demo-%'`),
    env.DB.prepare(`DELETE FROM companies WHERE id != ?`).bind(DEMO_COMPANY_ID),
  ]).catch(() => {});
  await env.DB.prepare('PRAGMA foreign_keys = ON;').run().catch(() => {});

  // 3. Seed generic international company: Acme Global Technologies Ltd.
  const today = getJakartaDateString();
  const year = parseInt(today.slice(0, 4), 10) || 2026;
  const demoHash = await hashPassword(DEMO_PASSWORD);

  await env.DB.prepare(
    `INSERT OR REPLACE INTO companies (
      id, tenant_id, name, legal_name, npwp, bpjs_kesehatan_code, bpjs_tk_code,
      address, phone, email, primary_color, anti_fake_gps_mode
    ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, '#0F766E', 'warn')`
  )
    .bind(
      DEMO_COMPANY_ID,
      'Acme Global Technologies',
      'Acme Global Technologies Ltd.',
      'REG-2026-ACME-001',
      '00010001',
      '99001122',
      '100 Innovation Way, Suite 400, Marina Bay, Singapore 018989',
      '+65 6555 0199',
      'hr@acmeglobal.example'
    )
    .run();

  // Branches (50km radius so testers from anywhere can try GPS clock-in smoothly)
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO branches (id, tenant_id, company_id, name, address, latitude, longitude, radius_meters, umk_amount, timezone)
       VALUES ('branch-sg', 'default', ?, 'Global HQ — Singapore', '100 Innovation Way, Marina Bay, Singapore', 1.2834, 103.8607, 50000, 0, 'Asia/Singapore')`
    ).bind(DEMO_COMPANY_ID),
    env.DB.prepare(
      `INSERT OR REPLACE INTO branches (id, tenant_id, company_id, name, address, latitude, longitude, radius_meters, umk_amount, timezone)
       VALUES ('branch-jkt', 'default', ?, 'APAC Hub — Jakarta', 'Sudirman Central Business District, Jakarta', -6.2255, 106.8095, 50000, 5067381, 'Asia/Jakarta')`
    ).bind(DEMO_COMPANY_ID),
  ]);

  // Departments
  await env.DB.batch([
    env.DB.prepare(`INSERT OR REPLACE INTO departments (id, tenant_id, company_id, name, code) VALUES ('dept-exec', 'default', ?, 'Executive', 'EXEC')`).bind(DEMO_COMPANY_ID),
    env.DB.prepare(`INSERT OR REPLACE INTO departments (id, tenant_id, company_id, name, code) VALUES ('dept-eng', 'default', ?, 'Engineering', 'ENG')`).bind(DEMO_COMPANY_ID),
    env.DB.prepare(`INSERT OR REPLACE INTO departments (id, tenant_id, company_id, name, code) VALUES ('dept-prod', 'default', ?, 'Product & Design', 'PROD')`).bind(DEMO_COMPANY_ID),
    env.DB.prepare(`INSERT OR REPLACE INTO departments (id, tenant_id, company_id, name, code) VALUES ('dept-hr', 'default', ?, 'People & Culture', 'HR')`).bind(DEMO_COMPANY_ID),
    env.DB.prepare(`INSERT OR REPLACE INTO departments (id, tenant_id, company_id, name, code) VALUES ('dept-fin', 'default', ?, 'Finance', 'FIN')`).bind(DEMO_COMPANY_ID),
    env.DB.prepare(`INSERT OR REPLACE INTO departments (id, tenant_id, company_id, name, code) VALUES ('dept-ops', 'default', ?, 'Operations', 'OPS')`).bind(DEMO_COMPANY_ID),
  ]);

  // Shift patterns
  await env.DB.batch([
    env.DB.prepare(`INSERT OR REPLACE INTO shift_patterns (id, tenant_id, name, code, start_time, end_time, break_minutes) VALUES ('shift-std', 'default', 'Standard Office (09:00-18:00)', 'standard', '09:00', '18:00', 60)`),
    env.DB.prepare(`INSERT OR REPLACE INTO shift_patterns (id, tenant_id, name, code, start_time, end_time, break_minutes) VALUES ('shift-flex', 'default', 'Hybrid Flex (08:30-17:30)', 'flex', '08:30', '17:30', 60)`),
    env.DB.prepare(`INSERT OR REPLACE INTO shift_patterns (id, tenant_id, name, code, start_time, end_time, break_minutes) VALUES ('shift-early', 'default', 'APAC Support (07:30-16:30)', 'early', '07:30', '16:30', 60)`),
  ]);

  // 6 Employees (full reporting tree for Org Chart & Directory)
  const employees = [
    {
      id: 'emp-demo-admin',
      branch: 'branch-sg',
      dept: 'dept-hr',
      deptName: 'People & Culture',
      manager: null,
      nik: 'ACME-001',
      name: 'Alex Morgan',
      gender: 'female',
      email: 'admin@demo.openhr.app',
      title: 'VP of People & Operations',
      salary: 28000000,
      allowance: 4000000,
      role: 'owner_admin',
      userId: 'usr-demo-admin',
    },
    {
      id: 'emp-demo-mgr',
      branch: 'branch-sg',
      dept: 'dept-eng',
      deptName: 'Engineering',
      manager: 'emp-demo-admin',
      nik: 'ACME-002',
      name: 'Sarah Chen',
      gender: 'female',
      email: 'manager@demo.openhr.app',
      title: 'Engineering Manager',
      salary: 24000000,
      allowance: 3000000,
      role: 'manager',
      userId: 'usr-demo-mgr',
    },
    {
      id: 'emp-demo-emp',
      branch: 'branch-sg',
      dept: 'dept-eng',
      deptName: 'Engineering',
      manager: 'emp-demo-mgr',
      nik: 'ACME-003',
      name: 'Daniel Kim',
      gender: 'male',
      email: 'employee@demo.openhr.app',
      title: 'Senior Software Engineer',
      salary: 18500000,
      allowance: 2000000,
      role: 'employee',
      userId: 'usr-demo-emp',
    },
    {
      id: 'emp-demo-fin',
      branch: 'branch-jkt',
      dept: 'dept-fin',
      deptName: 'Finance',
      manager: 'emp-demo-admin',
      nik: 'ACME-004',
      name: 'Priya Nair',
      gender: 'female',
      email: 'finance@demo.openhr.app',
      title: 'Senior Finance Specialist',
      salary: 16500000,
      allowance: 1500000,
      role: 'finance',
      userId: 'usr-demo-fin',
    },
    {
      id: 'emp-demo-des',
      branch: 'branch-jkt',
      dept: 'dept-prod',
      deptName: 'Product & Design',
      manager: 'emp-demo-mgr',
      nik: 'ACME-005',
      name: 'Lucas Silva',
      gender: 'male',
      email: 'lucas@demo.openhr.app',
      title: 'Lead Product Designer',
      salary: 17000000,
      allowance: 1500000,
      role: 'employee',
      userId: 'usr-demo-des',
    },
    {
      id: 'emp-demo-ops',
      branch: 'branch-jkt',
      dept: 'dept-ops',
      deptName: 'Operations',
      manager: 'emp-demo-admin',
      nik: 'ACME-006',
      name: 'Maya Patel',
      gender: 'female',
      email: 'maya@demo.openhr.app',
      title: 'Operations Coordinator',
      salary: 13500000,
      allowance: 1200000,
      role: 'employee',
      userId: 'usr-demo-ops',
    },
  ];

  for (let i = 0; i < employees.length; i++) {
    const e = employees[i];
    await env.DB.prepare(
      `INSERT OR REPLACE INTO employees (
        id, tenant_id, company_id, branch_id, department_id, manager_id,
        nik, full_name, ktp_number, date_of_birth, place_of_birth, gender, religion, marital_status, ptkp_status,
        address, phone, personal_email, company_email,
        employment_status, lifecycle_status, join_date, job_title, shift_pattern_id,
        base_salary, fixed_allowances, bank_name, bank_account_number, bank_account_holder
      ) VALUES (
        ?, 'default', ?, ?, ?, ?,
        ?, ?, ?, ?, 'Singapore', ?, 'Other', 'single', 'TK/0',
        '100 Innovation Way, Singapore', '+65 9000 0000', ?, ?,
        'PKWTT', 'active', '2024-03-01', ?, 'shift-std',
        ?, ?, 'Global Bank', '1002003004', ?
      )`
    )
      .bind(
        e.id,
        DEMO_COMPANY_ID,
        e.branch,
        e.dept,
        e.manager,
        e.nik,
        e.name,
        `DEMO-ID-000${i + 1}`,
        `199${i}-05-15`,
        e.gender,
        e.email,
        e.email,
        e.title,
        e.salary,
        e.allowance,
        e.name
      )
      .run();

    await env.DB.prepare(
      `INSERT OR REPLACE INTO users (id, tenant_id, email, password_hash, role, employee_id, is_active)
       VALUES (?, 'default', ?, ?, ?, ?, 1)`
    )
      .bind(e.userId, e.email, demoHash, e.role, e.id)
      .run();

    await env.DB.batch([
      env.DB.prepare(
        `INSERT OR REPLACE INTO leave_balances (id, tenant_id, employee_id, leave_type_id, year, total_entitled, used_days, remaining_days)
         VALUES (?, 'default', ?, 'lt-annual', ?, 12, 2, 10)`
      ).bind(`bal-${e.id}-annual`, e.id, year),
      env.DB.prepare(
        `INSERT OR REPLACE INTO leave_balances (id, tenant_id, employee_id, leave_type_id, year, total_entitled, used_days, remaining_days)
         VALUES (?, 'default', ?, 'lt-sick', ?, 14, 0, 14)`
      ).bind(`bal-${e.id}-sick`, e.id, year),
    ]);
  }

  // 4. Attendance (last 10 weekdays — leaving TODAY open for live Clock In/Out testing!)
  let seededWorkdays = 0;
  for (let offset = 1; offset <= 15 && seededWorkdays < 10; offset++) {
    const d = addDaysIso(today, -offset);
    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    seededWorkdays += 1;
    for (const e of employees) {
      const isLate = e.id === 'emp-demo-emp' && seededWorkdays === 2;
      const clockIn = isLate ? '09:18:00' : '08:54:00';
      const lateMins = isLate ? 18 : 0;
      const status = isLate ? 'late' : 'present';
      await env.DB.prepare(
        `INSERT OR REPLACE INTO attendance (
          id, tenant_id, employee_id, date, clock_in_time, clock_out_time,
          clock_in_status, status, late_minutes, early_minutes, actual_work_minutes, source
        ) VALUES (?, 'default', ?, ?, ?, '18:05:00', 'in_geofence', ?, ?, 0, 490, 'mobile')`
      )
        .bind(`att-demo-${e.id}-${d}`, e.id, d, clockIn, status, lateMins)
        .run()
        .catch(() => {});
    }
  }

  // 5. Shift Roster (next 7 days for Daniel & Lucas)
  for (let offset = 0; offset < 7; offset++) {
    const d = addDaysIso(today, offset);
    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
    const isOff = dow === 0 || dow === 6 ? 1 : 0;
    for (const empId of ['emp-demo-emp', 'emp-demo-des']) {
      await env.DB.prepare(
        `INSERT OR REPLACE INTO employee_rosters (id, tenant_id, employee_id, date, shift_pattern_id, is_off)
         VALUES (?, 'default', ?, ?, 'shift-std', ?)`
      )
        .bind(`ros-demo-${empId}-${d}`, empId, d, isOff)
        .run()
        .catch(() => {});
    }
  }

  // 6. Leave Requests & Overtime
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO leave_requests (
        id, tenant_id, employee_id, leave_type_id, department_id, reference_no,
        start_date, end_date, total_days, reason, status, submission_date
      ) VALUES (
        'lvr-demo-001', 'default', 'emp-demo-emp', 'lt-annual', 'dept-eng', 'LA-DEMO-0001',
        ?, ?, 3, 'Annual family trip to Bali', 'pending_admin', ?
      )`
    ).bind(addDaysIso(today, 7), addDaysIso(today, 9), today),
    env.DB.prepare(
      `INSERT OR REPLACE INTO leave_requests (
        id, tenant_id, employee_id, leave_type_id, department_id, reference_no,
        start_date, end_date, total_days, reason, status, submission_date,
        dept_head_decision, management_decision
      ) VALUES (
        'lvr-demo-002', 'default', 'emp-demo-des', 'lt-annual', 'dept-prod', 'LA-DEMO-0002',
        ?, ?, 2, 'Personal travel', 'approved', ?, 'APPROVED', 'APPROVED'
      )`
    ).bind(addDaysIso(today, -14), addDaysIso(today, -13), addDaysIso(today, -20)),
    env.DB.prepare(
      `INSERT OR REPLACE INTO overtime_requests (
        id, tenant_id, employee_id, date, start_time, end_time,
        planned_hours, actual_hours, reason, is_holiday_or_rest_day, status
      ) VALUES (
        'ot-demo-001', 'default', 'emp-demo-emp', ?, '18:30', '20:30',
        2, 2, 'Production database migration support', 0, 'pending'
      )`
    ).bind(addDaysIso(today, -1)),
  ]).catch(() => {});

  // 7. Payroll Runs & Payslips (previous 2 months — downloadable PDF payslips!)
  for (const monthsAgo of [1, 2]) {
    const p = prevMonthRange(today, monthsAgo);
    const runId = `prun-demo-${p.ym}`;
    let totalGross = 0;
    let totalDed = 0;
    let totalNet = 0;
    const computedItems = employees.map((e) => {
      const gross = e.salary + e.allowance;
      const bpjsKes = Math.round(Math.min(gross, 12000000) * 0.01);
      const bpjsJht = Math.round(gross * 0.02);
      const bpjsJp = Math.round(Math.min(gross, 10042300) * 0.01);
      const pph21 = Math.round(gross * 0.05);
      const ded = bpjsKes + bpjsJht + bpjsJp + pph21;
      const net = gross - ded;
      totalGross += gross;
      totalDed += ded;
      totalNet += net;
      return { e, gross, bpjsKes, bpjsJht, bpjsJp, pph21, ded, net };
    });

    await env.DB.prepare(
      `INSERT OR REPLACE INTO payroll_runs (
        id, tenant_id, period_start, period_end, payment_date, title, status,
        total_gross, total_deductions, total_take_home, total_employer_cost, employee_count,
        locked_by, locked_at, paid_by, paid_at
      ) VALUES (
        ?, 'default', ?, ?, ?, ?, 'paid',
        ?, ?, ?, ?, ?,
        'usr-demo-admin', CURRENT_TIMESTAMP, 'usr-demo-fin', CURRENT_TIMESTAMP
      )`
    )
      .bind(
        runId,
        p.start,
        p.end,
        p.pay,
        `Payroll ${p.label}`,
        totalGross,
        totalDed,
        totalNet,
        Math.round(totalGross * 1.06),
        employees.length
      )
      .run()
      .catch(() => {});

    for (const { e, gross, bpjsKes, bpjsJht, bpjsJp, pph21, ded, net } of computedItems) {
      await env.DB.prepare(
        `INSERT OR REPLACE INTO payroll_items (
          id, tenant_id, payroll_run_id, employee_id,
          employee_nik, employee_name, job_title, department_name, ptkp_status, bank_name, bank_account_number,
          base_salary, fixed_allowance, prorated_salary, days_worked, expected_working_days,
          gross_earnings, bpjs_kes_employee, bpjs_jht_employee, bpjs_jp_employee, pph21_amount,
          total_deductions, take_home_pay, is_locked
        ) VALUES (
          ?, 'default', ?, ?,
          ?, ?, ?, ?, 'TK/0', 'Global Bank', '1002003004',
          ?, ?, ?, 22, 22,
          ?, ?, ?, ?, ?,
          ?, ?, 1
        )`
      )
        .bind(
          `pitem-demo-${p.ym}-${e.id}`,
          runId,
          e.id,
          e.nik,
          e.name,
          e.title,
          e.deptName,
          e.salary,
          e.allowance,
          e.salary,
          gross,
          bpjsKes,
          bpjsJht,
          bpjsJp,
          pph21,
          ded,
          net
        )
        .run()
        .catch(() => {});
    }
  }

  // 8. Reimbursements / Expense Claims
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO reimbursements (
        id, tenant_id, employee_id, category, amount, description, payment_method, status, expense_date, project_ref
      ) VALUES (
        'reimb-demo-001', 'default', 'emp-demo-emp', 'Transport', 350000,
        'Airport taxi for Singapore client onboarding session', 'separate', 'approved', ?, 'CLOUD-Q4'
      )`
    ).bind(addDaysIso(today, -5)),
    env.DB.prepare(
      `INSERT OR REPLACE INTO reimbursements (
        id, tenant_id, employee_id, category, amount, description, payment_method, status, expense_date, project_ref
      ) VALUES (
        'reimb-demo-002', 'default', 'emp-demo-emp', 'Food', 485000,
        'Team lunch with regional product stakeholders', 'payroll', 'pending', ?, 'MOBILE-V2'
      )`
    ).bind(addDaysIso(today, -2)),
  ]).catch(() => {});

  // 9. Petty Cash Request
  await env.DB.prepare(
    `INSERT OR REPLACE INTO petty_cash_requests (
      id, tenant_id, employee_id, reference_no, department_id, department_label,
      purpose, requested_amount, status, approved_by, approved_at, disbursed_at, disbursed_by, disbursed_amount
    ) VALUES (
      'pc-demo-001', 'default', 'emp-demo-ops', 'PC-DEMO-001', 'dept-ops', 'Operations',
      'Q4 office pantry & visitor supplies float', 2500000, 'approved',
      'usr-demo-admin', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'usr-demo-fin', 2500000
    )`
  )
    .run()
    .catch(() => {});

  // 10. Office Expenses Planner
  const curMonth = today.slice(0, 7);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO office_expense_plans (id, tenant_id, title, category, vendor, estimated_amount, due_day, frequency, start_month, is_active, created_by)
       VALUES ('oep-demo-01', 'default', 'Cloud Infrastructure & Hosting', 'software', 'Cloudflare / AWS', 6500000, 5, 'monthly', ?, 1, 'usr-demo-fin')`
    ).bind(curMonth),
    env.DB.prepare(
      `INSERT OR REPLACE INTO office_expense_plans (id, tenant_id, title, category, vendor, estimated_amount, due_day, frequency, start_month, is_active, created_by)
       VALUES ('oep-demo-02', 'default', 'Coworking Space Lease (HQ)', 'rent', 'Marina Bay Workspace', 18000000, 1, 'monthly', ?, 1, 'usr-demo-fin')`
    ).bind(curMonth),
    env.DB.prepare(
      `INSERT OR REPLACE INTO office_expense_entries (id, tenant_id, plan_id, month, title, category, vendor, planned_amount, actual_amount, due_date, status, paid_by)
       VALUES ('oee-demo-01', 'default', 'oep-demo-01', ?, 'Cloud Infrastructure & Hosting', 'software', 'Cloudflare / AWS', 6500000, 6420000, ?, 'paid', 'usr-demo-fin')`
    ).bind(curMonth, `${curMonth}-05`),
    env.DB.prepare(
      `INSERT OR REPLACE INTO office_expense_entries (id, tenant_id, plan_id, month, title, category, vendor, planned_amount, due_date, status)
       VALUES ('oee-demo-02', 'default', 'oep-demo-02', ?, 'Coworking Space Lease (HQ)', 'rent', 'Marina Bay Workspace', 18000000, ?, 'planned')`
    ).bind(curMonth, `${curMonth}-15`),
  ]).catch(() => {});

  // 11. Benefits & Plans
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO benefit_plans (id, tenant_id, name, category, annual_limit, description, is_active)
       VALUES ('ben-demo-01', 'default', 'Health & Dental Shield', 'Medical', 15000000, 'Annual outpatient medical & dental reimbursement coverage for all permanent staff.', 1)`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO benefit_plans (id, tenant_id, name, category, annual_limit, description, is_active)
       VALUES ('ben-demo-02', 'default', 'Learning & Certification Stipend', 'Education', 7500000, 'Conferences, online courses, books, and professional certifications.', 1)`
    ),
  ]).catch(() => {});

  // 12. Tasks (TMS) + Activity Timeline
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO tasks (id, reference_no, title, description, category, priority, status, assignor_id, assignee_id, due_at, router)
       VALUES ('tsk-demo-01', 'TMS-DEMO-001', 'Prepare Q4 Architecture Roadmap', 'Draft system scalability milestones for regional APAC expansion.', 'project', 'high', 'in_progress', 'emp-demo-mgr', 'emp-demo-emp', ?, 'project')`
    ).bind(`${addDaysIso(today, 3)}T17:00:00Z`),
    env.DB.prepare(
      `INSERT OR REPLACE INTO tasks (id, reference_no, title, description, category, priority, status, assignor_id, assignee_id, due_at, completed_at, completed_by, completion_remarks, router)
       VALUES ('tsk-demo-02', 'TMS-DEMO-002', 'Finalize Mobile Onboarding UI Kit', 'Complete responsive icons and login flow assets.', 'project', 'medium', 'submitted', 'emp-demo-mgr', 'emp-demo-des', ?, CURRENT_TIMESTAMP, 'emp-demo-des', 'Ready for design review.', 'project')`
    ).bind(`${addDaysIso(today, 1)}T17:00:00Z`),
    env.DB.prepare(
      `INSERT OR REPLACE INTO tasks (id, reference_no, title, description, category, priority, status, assignor_id, assignee_id, due_at, completed_at, completed_by, approved_at, approved_by, approval_remarks, router)
       VALUES ('tsk-demo-03', 'TMS-DEMO-003', 'Audit Monthly Cloud Billing', 'Verify invoice reconciliation and cost center tags.', 'adhoc', 'medium', 'approved', 'emp-demo-admin', 'emp-demo-fin', ?, CURRENT_TIMESTAMP, 'emp-demo-fin', CURRENT_TIMESTAMP, 'emp-demo-admin', 'Approved and closed.', 'adhoc')`
    ).bind(`${addDaysIso(today, -2)}T17:00:00Z`),
    env.DB.prepare(
      `INSERT OR REPLACE INTO task_activities (id, task_id, actor_id, actor_name, action_type, status_after, note)
       VALUES ('tact-demo-01', 'tsk-demo-01', 'usr-demo-mgr', 'Sarah Chen', 'created', 'in_progress', 'Assigned Q4 architecture roadmap to Daniel Kim')`
    ),
  ]).catch(() => {});

  // 13. Timesheets (Projects & Entries)
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO timesheet_projects (id, tenant_id, code, name, client_name, hourly_rate, budget_hours, status)
       VALUES ('prj-demo-01', 'default', 'CLOUD-Q4', 'Cloud Platform Migration', 'Northstar Retail Group', 450000, 160, 'active')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO timesheet_projects (id, tenant_id, code, name, client_name, hourly_rate, budget_hours, status)
       VALUES ('prj-demo-02', 'default', 'MOBILE-V2', 'Customer Mobile App v2', 'Internal Product', 350000, 120, 'active')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO timesheet_entries (id, tenant_id, employee_id, project_id, work_date, hours, billable, description, status)
       VALUES ('tse-demo-01', 'default', 'emp-demo-emp', 'prj-demo-01', ?, 6.5, 1, 'API gateway load testing and latency profiling', 'approved')`
    ).bind(addDaysIso(today, -2)),
    env.DB.prepare(
      `INSERT OR REPLACE INTO timesheet_entries (id, tenant_id, employee_id, project_id, work_date, hours, billable, description, status)
       VALUES ('tse-demo-02', 'default', 'emp-demo-emp', 'prj-demo-02', ?, 4.0, 1, 'Offline sync queue optimization', 'submitted')`
    ).bind(addDaysIso(today, -1)),
  ]).catch(() => {});

  // 14. Business Travel (SPPD)
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO travel_requests (id, tenant_id, employee_id, sppd_number, destination, purpose, departure_date, return_date, days_count, per_diem_rate, per_diem_total, estimated_budget, status, approved_by)
       VALUES ('trv-demo-01', 'default', 'emp-demo-emp', 'SPPD-DEMO-001', 'Jakarta, Indonesia', 'APAC Engineering Architecture Workshop', ?, ?, 3, 750000, 2250000, 6500000, 'approved', 'usr-demo-mgr')`
    ).bind(addDaysIso(today, 10), addDaysIso(today, 12)),
    env.DB.prepare(
      `INSERT OR REPLACE INTO travel_requests (id, tenant_id, employee_id, sppd_number, destination, purpose, departure_date, return_date, days_count, per_diem_rate, per_diem_total, estimated_budget, status)
       VALUES ('trv-demo-02', 'default', 'emp-demo-mgr', 'SPPD-DEMO-002', 'Kuala Lumpur, Malaysia', 'Enterprise Client Kickoff', ?, ?, 2, 850000, 1700000, 5200000, 'pending')`
    ).bind(addDaysIso(today, 18), addDaysIso(today, 19)),
  ]).catch(() => {});

  // 15. Recruitment & Onboarding
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO job_openings (id, title, department_id, branch_id, employment_type, headcount, description, status, created_by, work_mode, experience_level, salary_min, salary_max, show_salary)
       VALUES ('job-demo-01', 'Senior Backend Engineer', 'dept-eng', 'branch-sg', 'PKWTT', 2, 'Build distributed APIs and edge services for global HR workflows.', 'open', 'usr-demo-admin', 'hybrid', 'senior', 20000000, 30000000, 1)`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO job_openings (id, title, department_id, branch_id, employment_type, headcount, description, status, created_by, work_mode, experience_level, salary_min, salary_max, show_salary)
       VALUES ('job-demo-02', 'Product Designer', 'dept-prod', 'branch-jkt', 'PKWTT', 1, 'Design intuitive web and mobile experiences across APAC markets.', 'open', 'usr-demo-admin', 'remote', 'mid', 15000000, 22000000, 1)`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO candidates (id, job_id, full_name, email, phone, stage, rating, tracking_code, ats_score, ats_status)
       VALUES ('cand-demo-01', 'job-demo-01', 'Elena Rostova', 'elena.r@example.com', '+65 8111 2233', 'interview', 5, 'APP-DEMO-01', 91, 'scored')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO candidates (id, job_id, full_name, email, phone, stage, rating, tracking_code, ats_score, ats_status)
       VALUES ('cand-demo-02', 'job-demo-01', 'Marcus Tan', 'marcus.t@example.com', '+65 8222 3344', 'screening', 4, 'APP-DEMO-02', 84, 'scored')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO candidates (id, job_id, full_name, email, phone, stage, rating, tracking_code, ats_score, ats_status)
       VALUES ('cand-demo-03', 'job-demo-02', 'Hana Sato', 'hana.s@example.com', '+62 812 9988 7766', 'offer', 5, 'APP-DEMO-03', 94, 'scored')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO onboarding_tasks (id, employee_id, title, owner_role, is_completed)
       VALUES ('onb-demo-01', 'emp-demo-ops', 'Complete Security & Compliance Orientation', 'HR', 1)`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO onboarding_tasks (id, employee_id, title, owner_role, is_completed)
       VALUES ('onb-demo-02', 'emp-demo-ops', 'Configure Laptop & Company SSO', 'IT', 0)`
    ),
  ]).catch(() => {});

  // 16. Performance & Training
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO review_cycles (id, title, cycle_type, start_date, end_date, status, created_by)
       VALUES ('cyc-demo-2026', '2026 H2 Performance Review', 'semi_annual', ?, ?, 'active', 'usr-demo-admin')`
    ).bind(`${year}-07-01`, `${year}-12-31`),
    env.DB.prepare(
      `INSERT OR REPLACE INTO performance_goals (id, cycle_id, employee_id, title, metric, weight, target_value, actual_value, status)
       VALUES ('goal-demo-01', 'cyc-demo-2026', 'emp-demo-emp', 'Reduce API p95 latency below 120ms', 'p95 latency (ms)', 40, '120ms', '108ms', 'on_track')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO performance_goals (id, cycle_id, employee_id, title, metric, weight, target_value, actual_value, status)
       VALUES ('goal-demo-02', 'cyc-demo-2026', 'emp-demo-emp', 'Ship Mobile ESS Offline Attendance v2', 'Milestone delivery', 60, '100%', '85%', 'on_track')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO trainings (id, tenant_id, title, provider, category, start_date, end_date, hours, location, description, status, created_by)
       VALUES ('trn-demo-01', 'default', 'Information Security & ISO 27001 Basics', 'Acme Security Academy', 'compliance', ?, ?, 4, 'Online (Live)', 'Mandatory annual security awareness & phishing defense training.', 'ongoing', 'usr-demo-admin')`
    ).bind(addDaysIso(today, -3), addDaysIso(today, 14)),
    env.DB.prepare(
      `INSERT OR REPLACE INTO trainings (id, tenant_id, title, provider, category, start_date, end_date, hours, location, description, status, created_by)
       VALUES ('trn-demo-02', 'default', 'Engineering Leadership Essentials', 'Global Leadership Lab', 'leadership', ?, ?, 8, 'Singapore HQ + Zoom', 'Coaching, 1-on-1 feedback, and technical roadmap planning.', 'planned', 'usr-demo-admin')`
    ).bind(addDaysIso(today, 12), addDaysIso(today, 13)),
    env.DB.prepare(
      `INSERT OR REPLACE INTO training_enrollments (id, tenant_id, training_id, employee_id, status, score)
       VALUES ('tenr-demo-01', 'default', 'trn-demo-01', 'emp-demo-emp', 'enrolled', NULL)`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO training_enrollments (id, tenant_id, training_id, employee_id, status, score)
       VALUES ('tenr-demo-02', 'default', 'trn-demo-02', 'emp-demo-mgr', 'enrolled', NULL)`
    ),
  ]).catch(() => {});

  // 17. Assets
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO company_assets (id, asset_tag, name, category, serial_number, purchase_date, purchase_cost, condition, status)
       VALUES ('ast-demo-01', 'ACME-LT-001', 'MacBook Pro 16" M3 Pro', 'laptop', 'C02ACME001', '2025-02-10', 38500000, 'good', 'assigned')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO company_assets (id, asset_tag, name, category, serial_number, purchase_date, purchase_cost, condition, status)
       VALUES ('ast-demo-02', 'ACME-MN-002', 'Dell UltraSharp 27" 4K', 'monitor', 'DL27ACME02', '2025-02-10', 9200000, 'good', 'assigned')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO company_assets (id, asset_tag, name, category, serial_number, purchase_date, purchase_cost, condition, status)
       VALUES ('ast-demo-03', 'ACME-PH-003', 'iPhone 15 Pro Test Device', 'phone', 'IP15ACME03', '2025-06-01', 19500000, 'good', 'available')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO asset_assignments (id, asset_id, employee_id, assigned_by, condition_out, notes)
       VALUES ('aasn-demo-01', 'ast-demo-01', 'emp-demo-emp', 'usr-demo-admin', 'good', 'Primary engineering workstation')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO asset_assignments (id, asset_id, employee_id, assigned_by, condition_out, notes)
       VALUES ('aasn-demo-02', 'ast-demo-02', 'emp-demo-des', 'usr-demo-admin', 'good', 'Design color-calibrated monitor')`
    ),
  ]).catch(() => {});

  // 18. Announcements & Policies
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO announcements (id, title, body, category, target_scope, require_ack, pinned, published_by)
       VALUES ('ann-demo-welcome', 'Welcome to Acme Global HR Demo',
         'This is a full-feature sandbox for Acme Global Technologies Ltd. Test attendance, leave approvals, payslips, claims, tasks, recruitment, and more. All data resets automatically every day at 00:00 WIB.',
         'memo', 'all', 0, 1, 'usr-demo-admin')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO announcements (id, title, body, category, target_scope, require_ack, pinned, published_by)
       VALUES ('ann-demo-policy', 'Hybrid Work & Security Policy (2026)',
         'Employees may work remotely up to 2 days per week with manager coordination. Please ensure full-disk encryption and 2FA are enabled on all work devices.',
         'policy', 'all', 1, 0, 'usr-demo-admin')`
    ),
  ]).catch(() => {});

  // 19. Social Feed, Surveys, and Helpdesk Tickets
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO social_posts (id, tenant_id, author_employee_id, author_user_id, post_type, kudos_recipient_id, kudos_badge, content, is_pinned)
       VALUES ('post-demo-01', 'default', 'emp-demo-mgr', 'usr-demo-mgr', 'kudos', 'emp-demo-emp', 'innovation',
         'Huge shoutout to Daniel Kim for cutting our API latency in half ahead of the Q4 launch!', 1)`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO social_posts (id, tenant_id, author_employee_id, author_user_id, post_type, content, is_pinned)
       VALUES ('post-demo-02', 'default', 'emp-demo-admin', 'usr-demo-admin', 'post',
         'Townhall slides for Q4 APAC expansion are now live. Thank you everyone for an incredible quarter!', 0)`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO surveys (id, tenant_id, title, description, survey_type, options_json, is_anonymous, status, closes_at, created_by)
       VALUES ('srv-demo-01', 'default', 'Q4 Hybrid Workplace Pulse',
         'Quick anonymous poll: how satisfied are you with our current hybrid work schedule?',
         'poll', '["Very Satisfied","Satisfied","Neutral","Needs Improvement"]', 1, 'active', ?, 'usr-demo-admin')`
    ).bind(addDaysIso(today, 30)),
    env.DB.prepare(
      `INSERT OR REPLACE INTO support_tickets (id, tenant_id, ticket_no, employee_id, category, priority, subject, description, status, assigned_to)
       VALUES ('tkt-demo-01', 'default', 'HD-DEMO-001', 'emp-demo-emp', 'it', 'normal',
         'Request VPN profile for Singapore staging cluster', 'Need updated WireGuard config for regional staging access.', 'open', 'usr-demo-admin')`
    ),
    env.DB.prepare(
      `INSERT OR REPLACE INTO support_tickets (id, tenant_id, ticket_no, employee_id, category, priority, subject, description, status, assigned_to, resolved_at)
       VALUES ('tkt-demo-02', 'default', 'HD-DEMO-002', 'emp-demo-des', 'hr', 'low',
         'Employment verification letter for visa renewal', 'Kindly issue a signed employment verification letter.', 'resolved', 'usr-demo-admin', CURRENT_TIMESTAMP)`
    ),
  ]).catch(() => {});

  // Record reset marker in scheduler_runs
  await env.DB.prepare(
    `INSERT INTO scheduler_runs (job_name, last_run_at, last_status, last_sent_count, last_summary)
     VALUES ('demo_daily_reset', CURRENT_TIMESTAMP, 'ok', ?, ?)
     ON CONFLICT(job_name) DO UPDATE SET
       last_run_at = CURRENT_TIMESTAMP,
       last_status = 'ok',
       last_sent_count = excluded.last_sent_count,
       last_summary = excluded.last_summary`
  )
    .bind(r2Deleted, `reset:${today}`)
    .run()
    .catch(() => {});

  return { ok: true, r2Deleted, resetDate: today };
}

let lastVerifiedDemoDate = '';
let inFlightDemoReset: Promise<{ ran: boolean; resetDate: string }> | null = null;

/**
 * Ensures the demo database has been reset for the current calendar day
 * (Asia/Jakarta). Uses an isolate-level date cache so normal requests incur
 * zero extra DB reads, and requires zero Cloudflare Cron Triggers.
 */
export async function runDemoDailyResetIfDue(env: Bindings): Promise<{ ran: boolean; resetDate: string }> {
  const today = getJakartaDateString();
  if (!isDemoEnv(env)) {
    return { ran: false, resetDate: today };
  }
  if (lastVerifiedDemoDate === today) {
    return { ran: false, resetDate: today };
  }
  if (inFlightDemoReset) {
    return inFlightDemoReset;
  }

  inFlightDemoReset = (async () => {
    try {
      const claim = await env.DB.prepare(
        `INSERT INTO scheduler_runs (job_name, last_run_at, last_status, last_sent_count, last_summary)
         VALUES ('demo_daily_reset', CURRENT_TIMESTAMP, 'running', 0, ?)
         ON CONFLICT(job_name) DO UPDATE SET
           last_run_at = CURRENT_TIMESTAMP,
           last_status = 'running',
           last_summary = excluded.last_summary
         WHERE last_summary NOT IN (?, ?)`
      )
        .bind(`resetting:${today}`, `reset:${today}`, `resetting:${today}`)
        .run();
      if ((claim.meta?.changes ?? 0) === 0) {
        lastVerifiedDemoDate = today;
        return { ran: false, resetDate: today };
      }
    } catch {
      // proceed to reset
    }

    await resetDemoDatabase(env);
    lastVerifiedDemoDate = today;
    return { ran: true, resetDate: today };
  })().finally(() => {
    inFlightDemoReset = null;
  });

  return inFlightDemoReset;
}
