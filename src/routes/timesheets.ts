import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { makeId } from '../utils/id';

export const timesheetRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

timesheetRoutes.use('*', authMiddleware);

timesheetRoutes.get('/projects', async (c) => {
  const [projectsRes, entriesRes] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM timesheet_projects ORDER BY status ASC, name ASC`).all<any>(),
    c.env.DB.prepare(`SELECT project_id, hours, billable, status FROM timesheet_entries`).all<any>(),
  ]);

  const entries = entriesRes.results || [];
  const projects = (projectsRes.results || []).map((p: any) => {
    const pEntries = entries.filter((e: any) => e.project_id === p.id && e.status !== 'rejected');
    const totalHours = pEntries.reduce((acc: number, e: any) => acc + Number(e.hours || 0), 0);
    const billableHours = pEntries
      .filter((e: any) => e.billable === 1)
      .reduce((acc: number, e: any) => acc + Number(e.hours || 0), 0);
    return {
      ...p,
      logged_hours: Math.round(totalHours * 100) / 100,
      billable_hours: Math.round(billableHours * 100) / 100,
      billable_amount: Math.round(billableHours * Number(p.hourly_rate || 0)),
    };
  });

  return c.json({ projects });
});

timesheetRoutes.post('/projects', requireRole(['owner_admin', 'manager', 'finance']), async (c) => {
  const body = await c.req.json();
  const code = String(body.code || '').trim().toUpperCase();
  const name = String(body.name || '').trim();
  if (!code || !name) return c.json({ error: 'Kode dan nama proyek wajib diisi.' }, 400);

  const id = makeId('prj');
  await c.env.DB.prepare(
    `INSERT INTO timesheet_projects (id, tenant_id, code, name, client_name, hourly_rate, budget_hours, status)
     VALUES (?, 'default', ?, ?, ?, ?, ?, 'active')`
  )
    .bind(
      id,
      code,
      name,
      body.client_name ? String(body.client_name).trim() : null,
      Math.max(0, Math.round(Number(body.hourly_rate || 0))),
      Math.max(0, Number(body.budget_hours || 0))
    )
    .run();

  return c.json({ message: 'Proyek timesheet berhasil dibuat.', id }, 201);
});

timesheetRoutes.put('/projects/:id', requireRole(['owner_admin', 'manager', 'finance']), async (c) => {
  const body = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE timesheet_projects
     SET status = COALESCE(?, status),
         hourly_rate = COALESCE(?, hourly_rate),
         budget_hours = COALESCE(?, budget_hours)
     WHERE id = ?`
  )
    .bind(
      body.status ?? null,
      body.hourly_rate !== undefined ? Math.round(Number(body.hourly_rate)) : null,
      body.budget_hours !== undefined ? Number(body.budget_hours) : null,
      c.req.param('id')
    )
    .run();
  return c.json({ message: 'Proyek diperbarui.' });
});

timesheetRoutes.delete('/projects/:id', requireRole(['owner_admin']), async (c) => {
  await c.env.DB.prepare(`DELETE FROM timesheet_projects WHERE id = ?`).bind(c.req.param('id')).run();
  return c.json({ message: 'Proyek dihapus.' });
});

timesheetRoutes.get('/entries', async (c) => {
  const user = c.get('user');
  const scope = c.req.query('scope');
  const projectId = c.req.query('project_id');

  let sql = `
    SELECT te.*, e.full_name as employee_name, e.nik as employee_nik,
           tp.code as project_code, tp.name as project_name, tp.client_name, tp.hourly_rate
    FROM timesheet_entries te
    JOIN employees e ON te.employee_id = e.id
    JOIN timesheet_projects tp ON te.project_id = tp.id
    WHERE 1=1
  `;
  const params: any[] = [];
  if (scope === 'mine' || user.role === 'employee') {
    sql += ` AND te.employee_id = ?`;
    params.push(user.employeeId);
  }
  if (projectId) {
    sql += ` AND te.project_id = ?`;
    params.push(projectId);
  }
  sql += ` ORDER BY te.work_date DESC, te.created_at DESC LIMIT 200`;

  const rows = await c.env.DB.prepare(sql).bind(...params).all<any>();
  return c.json({ entries: rows.results || [] });
});

timesheetRoutes.post('/entries', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const employeeId = body.employee_id && user.role !== 'employee' ? body.employee_id : user.employeeId;
  if (!employeeId) return c.json({ error: 'Akun tidak terhubung ke karyawan.' }, 400);

  const projectId = String(body.project_id || '').trim();
  const workDate = String(body.work_date || '').trim();
  const hours = Number(body.hours || 0);
  if (!projectId || !workDate || !Number.isFinite(hours) || hours <= 0 || hours > 24) {
    return c.json({ error: 'Proyek, tanggal, dan jam kerja (0.25–24 jam) wajib valid.' }, 400);
  }

  const id = makeId('ts');
  await c.env.DB.prepare(
    `INSERT INTO timesheet_entries (id, tenant_id, employee_id, project_id, work_date, hours, billable, description, status)
     VALUES (?, 'default', ?, ?, ?, ?, ?, ?, 'submitted')`
  )
    .bind(id, employeeId, projectId, workDate, hours, body.billable === false ? 0 : 1, body.description || null)
    .run();

  return c.json({ message: 'Timesheet berhasil dicatat.', id }, 201);
});

timesheetRoutes.post('/entries/:id/review', requireRole(['owner_admin', 'manager', 'finance']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  if (!['approved', 'rejected'].includes(body.status)) {
    return c.json({ error: 'Status harus approved atau rejected.' }, 400);
  }
  await c.env.DB.prepare(`UPDATE timesheet_entries SET status = ?, approved_by = ? WHERE id = ?`)
    .bind(body.status, user.userId, c.req.param('id'))
    .run();
  return c.json({ message: `Timesheet berhasil di-${body.status}.` });
});

timesheetRoutes.delete('/entries/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(`SELECT employee_id, status FROM timesheet_entries WHERE id = ?`).bind(id).first<any>();
  if (!row) return c.json({ error: 'Not found' }, 404);
  if (user.role === 'employee' && (row.employee_id !== user.employeeId || row.status === 'approved')) {
    return c.json({ error: 'Forbidden' }, 403);
  }
  await c.env.DB.prepare(`DELETE FROM timesheet_entries WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Entri timesheet dihapus.' });
});
