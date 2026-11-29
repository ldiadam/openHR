import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { makeId } from '../utils/id';

export const benefitRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

benefitRoutes.use('*', authMiddleware);

benefitRoutes.get('/plans', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT bp.*, el.name as level_name, el.code as level_code
     FROM benefit_plans bp
     LEFT JOIN employee_levels el ON bp.level_id = el.id
     ORDER BY bp.is_active DESC, bp.category ASC`
  ).all<any>();
  return c.json({ plans: rows.results || [] });
});

benefitRoutes.post('/plans', requireRole(['owner_admin']), async (c) => {
  const body = await c.req.json();
  const name = String(body.name || '').trim();
  const category = String(body.category || '').trim();
  const annualLimit = Math.max(0, Number(body.annual_limit || 0));
  if (!name || !category) return c.json({ error: 'Nama dan kategori plafon wajib diisi.' }, 400);

  const id = makeId('bp');
  await c.env.DB.prepare(
    `INSERT INTO benefit_plans (id, tenant_id, name, category, annual_limit, level_id, description, is_active)
     VALUES (?, 'default', ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      name,
      category,
      annualLimit,
      body.level_id || null,
      body.description ? String(body.description).trim() : null,
      body.is_active === false || body.is_active === 0 ? 0 : 1
    )
    .run();

  return c.json({ message: 'Plafon benefit / medis berhasil ditambahkan.', id }, 201);
});

benefitRoutes.put('/plans/:id', requireRole(['owner_admin']), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE benefit_plans SET
      name = COALESCE(?, name),
      category = COALESCE(?, category),
      annual_limit = COALESCE(?, annual_limit),
      level_id = ?,
      description = ?,
      is_active = COALESCE(?, is_active)
     WHERE id = ?`
  )
    .bind(
      body.name ?? null,
      body.category ?? null,
      body.annual_limit !== undefined ? Math.max(0, Number(body.annual_limit)) : null,
      body.level_id !== undefined ? (body.level_id || null) : null,
      body.description !== undefined ? (body.description || null) : null,
      body.is_active !== undefined ? (body.is_active ? 1 : 0) : null,
      id
    )
    .run();
  return c.json({ message: 'Plafon benefit diperbarui.' });
});

benefitRoutes.delete('/plans/:id', requireRole(['owner_admin']), async (c) => {
  await c.env.DB.prepare(`DELETE FROM benefit_plans WHERE id = ?`).bind(c.req.param('id')).run();
  return c.json({ message: 'Plafon benefit dihapus.' });
});

// Employee's annual benefit balances (calculated from active benefit_plans minus YTD reimbursements)
benefitRoutes.get('/balances', async (c) => {
  const user = c.get('user');
  const empId = user.role === 'owner_admin' && c.req.query('employee_id')
    ? c.req.query('employee_id')!
    : user.employeeId;

  if (!empId) return c.json({ balances: [] });

  const year = String(c.req.query('year') || new Date().getFullYear());
  const emp = await c.env.DB.prepare(`SELECT id, level_id FROM employees WHERE id = ?`).bind(empId).first<any>();
  if (!emp) return c.json({ balances: [] });

  const [plansRes, usedRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT * FROM benefit_plans
       WHERE COALESCE(is_active, 1) = 1
         AND (level_id IS NULL OR level_id = ?)
       ORDER BY CASE WHEN level_id IS NOT NULL THEN 0 ELSE 1 END, category ASC`
    )
      .bind(emp.level_id || '')
      .all<any>(),
    c.env.DB.prepare(
      `SELECT LOWER(category) as cat_lower, COALESCE(SUM(amount), 0) as used_amount
       FROM reimbursements
       WHERE employee_id = ?
         AND status IN ('pending', 'approved', 'paid')
         AND substr(COALESCE(expense_date, created_at), 1, 4) = ?
       GROUP BY LOWER(category)`
    )
      .bind(empId, year)
      .all<any>(),
  ]);

  const usedMap = new Map<string, number>();
  for (const row of usedRes.results || []) {
    usedMap.set(String(row.cat_lower || '').trim(), Number(row.used_amount || 0));
  }

  // Deduplicate by category keeping level-specific plan first
  const seenCats = new Set<string>();
  const balances: any[] = [];
  for (const plan of plansRes.results || []) {
    const key = String(plan.category || '').trim().toLowerCase();
    if (!key || seenCats.has(key)) continue;
    seenCats.add(key);
    const used = usedMap.get(key) || 0;
    const limit = Number(plan.annual_limit || 0);
    balances.push({
      id: plan.id,
      name: plan.name,
      category: plan.category,
      description: plan.description,
      annual_limit: limit,
      used_amount: used,
      remaining_amount: Math.max(0, limit - used),
    });
  }

  return c.json({ year, balances });
});
