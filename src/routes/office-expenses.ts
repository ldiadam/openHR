import { Hono } from 'hono';
import { Bindings, UserRole } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { makeId } from '../utils/id';

export const OFFICE_EXPENSE_CATEGORIES = [
  'rent',
  'utilities',
  'internet_telecom',
  'software_saas',
  'building_maintenance',
  'cleaning_security',
  'supplies',
  'insurance',
  'tax_fees',
  'other',
] as const;

export const OFFICE_EXPENSE_FREQUENCIES = ['monthly', 'quarterly', 'yearly'] as const;
export const OFFICE_EXPENSE_METHODS = ['transfer', 'auto_debit', 'virtual_account', 'cash', 'card'] as const;
export const OFFICE_EXPENSE_STATUSES = ['planned', 'paid', 'skipped'] as const;

const ALLOWED_ROLES: UserRole[] = ['owner_admin', 'finance', 'manager'];

function isValidMonth(month: unknown): month is string {
  return typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

function currentMonthISO(): string {
  return new Date().toISOString().slice(0, 7);
}

function clampDueDate(month: string, dueDay: number): string {
  const [yStr, mStr] = month.split('-');
  const year = Number(yStr);
  const monthNum = Number(mStr);
  const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  const safeDay = Math.min(Math.max(1, Math.round(dueDay || 1)), lastDay);
  return `${month}-${String(safeDay).padStart(2, '0')}`;
}

function monthDiff(fromMonth: string, toMonth: string): number {
  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

function planMatchesMonth(plan: any, targetMonth: string): boolean {
  const startMonth = isValidMonth(plan.start_month) ? plan.start_month : null;
  if (startMonth && targetMonth < startMonth) return false;
  const freq = String(plan.frequency || 'monthly');
  if (freq === 'monthly') return true;
  const base = startMonth || (plan.created_at ? String(plan.created_at).slice(0, 7) : targetMonth);
  const diff = monthDiff(isValidMonth(base) ? base : targetMonth, targetMonth);
  if (diff < 0) return false;
  if (freq === 'quarterly') return diff % 3 === 0;
  if (freq === 'yearly') return diff % 12 === 0;
  return true;
}

export const officeExpensesRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

officeExpensesRoutes.use('*', authMiddleware);
officeExpensesRoutes.use('*', requireRole(ALLOWED_ROLES));

/* ------------------------------------------------------------------ */
/* Recurring Expense Templates (Plans)                                 */
/* ------------------------------------------------------------------ */

officeExpensesRoutes.get('/plans', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT * FROM office_expense_plans
     ORDER BY is_active DESC, due_day ASC, title ASC`
  ).all<any>();

  return c.json({ plans: rows.results || [] });
});

officeExpensesRoutes.post('/plans', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({} as any));

  const title = String(body.title || '').trim();
  const category = OFFICE_EXPENSE_CATEGORIES.includes(body.category) ? body.category : 'utilities';
  const vendor = body.vendor ? String(body.vendor).trim() : null;
  const estimatedAmount = parseFloat(body.estimated_amount);
  const dueDay = body.due_day != null ? parseInt(body.due_day, 10) : 1;
  const frequency = OFFICE_EXPENSE_FREQUENCIES.includes(body.frequency) ? body.frequency : 'monthly';
  const startMonth = isValidMonth(body.start_month) ? body.start_month : currentMonthISO();
  const paymentMethod = OFFICE_EXPENSE_METHODS.includes(body.payment_method)
    ? body.payment_method
    : 'transfer';
  const notes = body.notes ? String(body.notes).trim() : null;

  if (!title) return c.json({ error: 'Nama pengeluaran rutin wajib diisi.' }, 400);
  if (!Number.isFinite(estimatedAmount) || estimatedAmount <= 0) {
    return c.json({ error: 'Estimasi nominal harus lebih dari 0.' }, 400);
  }
  if (!Number.isFinite(dueDay) || dueDay < 1 || dueDay > 31) {
    return c.json({ error: 'Tanggal jatuh tempo harus antara 1 dan 31.' }, 400);
  }

  const id = makeId('oep');
  await c.env.DB.prepare(
    `INSERT INTO office_expense_plans (
      id, tenant_id, title, category, vendor, estimated_amount, due_day,
      frequency, start_month, payment_method, notes, is_active, created_by
    ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  )
    .bind(
      id,
      title,
      category,
      vendor,
      Math.round(estimatedAmount * 100) / 100,
      dueDay,
      frequency,
      startMonth,
      paymentMethod,
      notes,
      user.userId
    )
    .run();

  const plan = await c.env.DB.prepare(`SELECT * FROM office_expense_plans WHERE id = ?`)
    .bind(id)
    .first<any>();

  return c.json({ message: 'Template pengeluaran rutin ditambahkan.', id, plan }, 201);
});

officeExpensesRoutes.put('/plans/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({} as any));

  const existing = await c.env.DB.prepare(`SELECT * FROM office_expense_plans WHERE id = ?`)
    .bind(id)
    .first<any>();
  if (!existing) return c.json({ error: 'Template pengeluaran tidak ditemukan.' }, 404);

  const title = body.title != null ? String(body.title).trim() : existing.title;
  const category =
    body.category && OFFICE_EXPENSE_CATEGORIES.includes(body.category)
      ? body.category
      : existing.category;
  const vendor = body.vendor !== undefined ? (body.vendor ? String(body.vendor).trim() : null) : existing.vendor;
  const estimatedAmount =
    body.estimated_amount != null ? parseFloat(body.estimated_amount) : Number(existing.estimated_amount);
  const dueDay = body.due_day != null ? parseInt(body.due_day, 10) : Number(existing.due_day);
  const frequency =
    body.frequency && OFFICE_EXPENSE_FREQUENCIES.includes(body.frequency)
      ? body.frequency
      : existing.frequency;
  const startMonth =
    body.start_month !== undefined
      ? isValidMonth(body.start_month)
        ? body.start_month
        : existing.start_month
      : existing.start_month;
  const paymentMethod =
    body.payment_method && OFFICE_EXPENSE_METHODS.includes(body.payment_method)
      ? body.payment_method
      : existing.payment_method;
  const notes = body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : existing.notes;
  const isActive =
    body.is_active !== undefined ? (body.is_active ? 1 : 0) : Number(existing.is_active);

  if (!title) return c.json({ error: 'Nama pengeluaran rutin wajib diisi.' }, 400);
  if (!Number.isFinite(estimatedAmount) || estimatedAmount <= 0) {
    return c.json({ error: 'Estimasi nominal harus lebih dari 0.' }, 400);
  }
  if (!Number.isFinite(dueDay) || dueDay < 1 || dueDay > 31) {
    return c.json({ error: 'Tanggal jatuh tempo harus antara 1 dan 31.' }, 400);
  }

  await c.env.DB.prepare(
    `UPDATE office_expense_plans SET
      title = ?,
      category = ?,
      vendor = ?,
      estimated_amount = ?,
      due_day = ?,
      frequency = ?,
      start_month = ?,
      payment_method = ?,
      notes = ?,
      is_active = ?,
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(
      title,
      category,
      vendor,
      Math.round(estimatedAmount * 100) / 100,
      dueDay,
      frequency,
      startMonth,
      paymentMethod,
      notes,
      isActive,
      id
    )
    .run();

  const plan = await c.env.DB.prepare(`SELECT * FROM office_expense_plans WHERE id = ?`)
    .bind(id)
    .first<any>();

  return c.json({ message: 'Template pengeluaran diperbarui.', plan });
});

officeExpensesRoutes.delete('/plans/:id', async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT id FROM office_expense_plans WHERE id = ?`)
    .bind(id)
    .first();
  if (!existing) return c.json({ error: 'Template pengeluaran tidak ditemukan.' }, 404);

  await c.env.DB.prepare(`DELETE FROM office_expense_plans WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Template pengeluaran dihapus.' });
});

/* ------------------------------------------------------------------ */
/* Monthly Expense Entries                                             */
/* ------------------------------------------------------------------ */

officeExpensesRoutes.get('/entries', async (c) => {
  const rawMonth = c.req.query('month');
  const month = isValidMonth(rawMonth) ? rawMonth : currentMonthISO();

  const [entriesRes, plansCountRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT * FROM office_expense_entries
       WHERE month = ?
       ORDER BY due_date ASC, created_at ASC`
    )
      .bind(month)
      .all<any>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS n FROM office_expense_plans WHERE is_active = 1`).first<{
      n: number;
    }>(),
  ]);

  const entries = entriesRes.results || [];
  const today = new Date().toISOString().slice(0, 10);

  let plannedTotal = 0;
  let paidTotal = 0;
  let remainingTotal = 0;
  let paidCount = 0;
  let overdueCount = 0;
  let skippedCount = 0;

  for (const row of entries) {
    const planned = Number(row.planned_amount || 0);
    const actual = row.actual_amount != null ? Number(row.actual_amount) : planned;
    if (row.status === 'skipped') {
      skippedCount += 1;
      continue;
    }
    plannedTotal += planned;
    if (row.status === 'paid') {
      paidTotal += actual;
      paidCount += 1;
    } else {
      remainingTotal += planned;
      if (String(row.due_date || '') < today) {
        overdueCount += 1;
      }
    }
  }

  return c.json({
    month,
    entries,
    activePlansCount: Number(plansCountRes?.n || 0),
    summary: {
      plannedTotal: Math.round(plannedTotal * 100) / 100,
      paidTotal: Math.round(paidTotal * 100) / 100,
      remainingTotal: Math.round(remainingTotal * 100) / 100,
      variance: Math.round((plannedTotal - (paidTotal + remainingTotal)) * 100) / 100,
      paidCount,
      overdueCount,
      skippedCount,
      totalCount: entries.length,
    },
  });
});

officeExpensesRoutes.post('/entries/generate', async (c) => {
  const body = await c.req.json().catch(() => ({} as any));
  const month = isValidMonth(body.month) ? body.month : currentMonthISO();

  const [plansRes, existingRes] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM office_expense_plans WHERE is_active = 1`).all<any>(),
    c.env.DB.prepare(`SELECT plan_id FROM office_expense_entries WHERE month = ? AND plan_id IS NOT NULL`)
      .bind(month)
      .all<{ plan_id: string }>(),
  ]);

  const existingPlanIds = new Set((existingRes.results || []).map((r) => r.plan_id));
  let generatedCount = 0;
  let skippedCount = 0;

  for (const plan of plansRes.results || []) {
    if (existingPlanIds.has(plan.id) || !planMatchesMonth(plan, month)) {
      skippedCount += 1;
      continue;
    }
    const id = makeId('oee');
    const dueDate = clampDueDate(month, Number(plan.due_day || 1));
    await c.env.DB.prepare(
      `INSERT INTO office_expense_entries (
        id, tenant_id, plan_id, month, title, category, vendor, payment_method,
        planned_amount, due_date, status, notes
      ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, 'planned', ?)`
    )
      .bind(
        id,
        plan.id,
        month,
        plan.title,
        plan.category || 'utilities',
        plan.vendor || null,
        plan.payment_method || 'transfer',
        Number(plan.estimated_amount || 0),
        dueDate,
        plan.notes || null
      )
      .run();
    generatedCount += 1;
  }

  return c.json({
    message:
      generatedCount > 0
        ? `${generatedCount} pengeluaran rutin ditambahkan ke bulan ${month}.`
        : `Semua pengeluaran rutin untuk bulan ${month} sudah ada.`,
    month,
    generatedCount,
    skippedCount,
  });
});

officeExpensesRoutes.post('/entries', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({} as any));

  const month = isValidMonth(body.month) ? body.month : currentMonthISO();
  const title = String(body.title || '').trim();
  const category = OFFICE_EXPENSE_CATEGORIES.includes(body.category) ? body.category : 'other';
  const vendor = body.vendor ? String(body.vendor).trim() : null;
  const paymentMethod = OFFICE_EXPENSE_METHODS.includes(body.payment_method)
    ? body.payment_method
    : 'transfer';
  const plannedAmount = parseFloat(body.planned_amount);
  const dueDate =
    typeof body.due_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.due_date)
      ? body.due_date
      : clampDueDate(month, 1);
  const status = OFFICE_EXPENSE_STATUSES.includes(body.status) ? body.status : 'planned';
  const actualAmount =
    body.actual_amount != null
      ? parseFloat(body.actual_amount)
      : status === 'paid'
        ? plannedAmount
        : null;
  const referenceNo = body.reference_no ? String(body.reference_no).trim() : null;
  const notes = body.notes ? String(body.notes).trim() : null;

  if (!title) return c.json({ error: 'Nama pengeluaran wajib diisi.' }, 400);
  if (!Number.isFinite(plannedAmount) || plannedAmount <= 0) {
    return c.json({ error: 'Nominal rencana harus lebih dari 0.' }, 400);
  }

  const id = makeId('oee');
  await c.env.DB.prepare(
    `INSERT INTO office_expense_entries (
      id, tenant_id, plan_id, month, title, category, vendor, payment_method,
      planned_amount, actual_amount, due_date, status, paid_at, paid_by, reference_no, notes
    ) VALUES (?, 'default', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      month,
      title,
      category,
      vendor,
      paymentMethod,
      Math.round(plannedAmount * 100) / 100,
      actualAmount != null && Number.isFinite(actualAmount) ? Math.round(actualAmount * 100) / 100 : null,
      dueDate,
      status,
      status === 'paid' ? new Date().toISOString() : null,
      status === 'paid' ? user.userId : null,
      referenceNo,
      notes
    )
    .run();

  const entry = await c.env.DB.prepare(`SELECT * FROM office_expense_entries WHERE id = ?`)
    .bind(id)
    .first<any>();

  return c.json({ message: 'Pengeluaran ditambahkan ke rencana bulanan.', id, entry }, 201);
});

officeExpensesRoutes.put('/entries/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({} as any));

  const existing = await c.env.DB.prepare(`SELECT * FROM office_expense_entries WHERE id = ?`)
    .bind(id)
    .first<any>();
  if (!existing) return c.json({ error: 'Item pengeluaran tidak ditemukan.' }, 404);

  const title = body.title != null ? String(body.title).trim() : existing.title;
  const category =
    body.category && OFFICE_EXPENSE_CATEGORIES.includes(body.category)
      ? body.category
      : existing.category;
  const vendor = body.vendor !== undefined ? (body.vendor ? String(body.vendor).trim() : null) : existing.vendor;
  const paymentMethod =
    body.payment_method && OFFICE_EXPENSE_METHODS.includes(body.payment_method)
      ? body.payment_method
      : existing.payment_method;
  const plannedAmount =
    body.planned_amount != null ? parseFloat(body.planned_amount) : Number(existing.planned_amount);
  const dueDate =
    typeof body.due_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.due_date)
      ? body.due_date
      : existing.due_date;
  const status =
    body.status && OFFICE_EXPENSE_STATUSES.includes(body.status) ? body.status : existing.status;

  if (!title) return c.json({ error: 'Nama pengeluaran wajib diisi.' }, 400);
  if (!Number.isFinite(plannedAmount) || plannedAmount <= 0) {
    return c.json({ error: 'Nominal rencana harus lebih dari 0.' }, 400);
  }

  let actualAmount: number | null =
    body.actual_amount !== undefined
      ? body.actual_amount === null || body.actual_amount === ''
        ? null
        : parseFloat(body.actual_amount)
      : existing.actual_amount;

  if (status === 'paid' && (actualAmount == null || !Number.isFinite(actualAmount))) {
    actualAmount = plannedAmount;
  }
  if (status === 'planned') {
    actualAmount = body.actual_amount !== undefined ? actualAmount : null;
  }

  const paidAt =
    status === 'paid'
      ? existing.paid_at || new Date().toISOString()
      : null;
  const paidBy = status === 'paid' ? existing.paid_by || user.userId : null;
  const referenceNo =
    body.reference_no !== undefined
      ? body.reference_no
        ? String(body.reference_no).trim()
        : null
      : existing.reference_no;
  const notes =
    body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : existing.notes;

  await c.env.DB.prepare(
    `UPDATE office_expense_entries SET
      title = ?,
      category = ?,
      vendor = ?,
      payment_method = ?,
      planned_amount = ?,
      actual_amount = ?,
      due_date = ?,
      status = ?,
      paid_at = ?,
      paid_by = ?,
      reference_no = ?,
      notes = ?,
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(
      title,
      category,
      vendor,
      paymentMethod,
      Math.round(plannedAmount * 100) / 100,
      actualAmount != null && Number.isFinite(actualAmount) ? Math.round(actualAmount * 100) / 100 : null,
      dueDate,
      status,
      paidAt,
      paidBy,
      referenceNo,
      notes,
      id
    )
    .run();

  const entry = await c.env.DB.prepare(`SELECT * FROM office_expense_entries WHERE id = ?`)
    .bind(id)
    .first<any>();

  return c.json({ message: 'Pengeluaran bulanan diperbarui.', entry });
});

officeExpensesRoutes.delete('/entries/:id', async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT id FROM office_expense_entries WHERE id = ?`)
    .bind(id)
    .first();
  if (!existing) return c.json({ error: 'Item pengeluaran tidak ditemukan.' }, 404);

  await c.env.DB.prepare(`DELETE FROM office_expense_entries WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Item pengeluaran dihapus.' });
});
