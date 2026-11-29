import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { makeId } from '../utils/id';

export const travelRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

travelRoutes.use('*', authMiddleware);

export function calculateTravelDays(departureDate: string, returnDate: string): number {
  const start = Date.parse(departureDate);
  const end = Date.parse(returnDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 1;
  return Math.max(1, Math.round((end - start) / 86400000) + 1);
}

travelRoutes.get('/', async (c) => {
  const user = c.get('user');
  const scope = c.req.query('scope');

  let sql = `
    SELECT tr.*, e.full_name as employee_name, e.nik as employee_nik, d.name as department_name
    FROM travel_requests tr
    JOIN employees e ON tr.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE 1=1
  `;
  const params: any[] = [];
  if (scope === 'mine' || user.role === 'employee') {
    sql += ` AND tr.employee_id = ?`;
    params.push(user.employeeId);
  }
  sql += ` ORDER BY tr.created_at DESC`;

  const rows = await c.env.DB.prepare(sql).bind(...params).all<any>();
  return c.json({ requests: rows.results || [] });
});

travelRoutes.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const employeeId = body.employee_id && user.role !== 'employee' ? body.employee_id : user.employeeId;
  if (!employeeId) return c.json({ error: 'Akun tidak terhubung ke karyawan.' }, 400);

  const destination = String(body.destination || '').trim();
  const purpose = String(body.purpose || '').trim();
  const departureDate = String(body.departure_date || '').trim();
  const returnDate = String(body.return_date || '').trim();
  if (!destination || !purpose || !departureDate || !returnDate) {
    return c.json({ error: 'Tujuan, keperluan, tanggal berangkat, dan tanggal kembali wajib diisi.' }, 400);
  }

  const daysCount = calculateTravelDays(departureDate, returnDate);
  const perDiemRate = Math.max(0, Math.round(Number(body.per_diem_rate || 0)));
  const perDiemTotal = daysCount * perDiemRate;
  const estimatedBudget = Math.max(perDiemTotal, Math.round(Number(body.estimated_budget || perDiemTotal)));

  const id = makeId('trv');
  const sppdNumber = `SPPD-${new Date().toISOString().slice(0, 7).replace('-', '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  await c.env.DB.prepare(
    `INSERT INTO travel_requests (
      id, tenant_id, employee_id, sppd_number, destination, purpose,
      departure_date, return_date, days_count, per_diem_rate, per_diem_total, estimated_budget, status
    ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
  )
    .bind(
      id,
      employeeId,
      sppdNumber,
      destination,
      purpose,
      departureDate,
      returnDate,
      daysCount,
      perDiemRate,
      perDiemTotal,
      estimatedBudget
    )
    .run();

  return c.json({ message: 'Pengajuan SPPD perjalanan dinas berhasil dibuat.', id, sppd_number: sppdNumber }, 201);
});

travelRoutes.post('/:id/review', requireRole(['owner_admin', 'manager', 'finance']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  if (!['approved', 'rejected', 'settled'].includes(body.status)) {
    return c.json({ error: 'Status tidak valid.' }, 400);
  }
  await c.env.DB.prepare(`UPDATE travel_requests SET status = ?, approved_by = ? WHERE id = ?`)
    .bind(body.status, user.userId, c.req.param('id'))
    .run();
  return c.json({ message: `Status SPPD diperbarui menjadi ${body.status}.` });
});

travelRoutes.get('/:id/expenses', async (c) => {
  const id = c.req.param('id');
  const rows = await c.env.DB.prepare(
    `SELECT * FROM travel_expenses WHERE travel_id = ? ORDER BY expense_date DESC`
  )
    .bind(id)
    .all<any>();
  return c.json({ expenses: rows.results || [] });
});

travelRoutes.post('/:id/expenses', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const trv = await c.env.DB.prepare(`SELECT employee_id FROM travel_requests WHERE id = ?`).bind(id).first<any>();
  if (!trv) return c.json({ error: 'SPPD tidak ditemukan.' }, 404);
  if (user.role === 'employee' && trv.employee_id !== user.employeeId) return c.json({ error: 'Forbidden' }, 403);

  const body = await c.req.json();
  const amount = Math.max(0, Math.round(Number(body.amount || 0)));
  if (!body.category || amount <= 0 || !body.expense_date) {
    return c.json({ error: 'Kategori, tanggal, dan nominal biaya wajib diisi.' }, 400);
  }

  await c.env.DB.prepare(
    `INSERT INTO travel_expenses (id, travel_id, category, description, amount, expense_date)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(makeId('txp'), id, body.category, body.description || null, amount, body.expense_date)
    .run();

  const totalRow = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(amount), 0) as total FROM travel_expenses WHERE travel_id = ?`
  )
    .bind(id)
    .first<any>();

  await c.env.DB.prepare(`UPDATE travel_requests SET actual_expense = ? WHERE id = ?`)
    .bind(Number(totalRow?.total || 0), id)
    .run();

  return c.json({ message: 'Pengeluaran dinas dicatat.' }, 201);
});
