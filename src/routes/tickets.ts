import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { makeId } from '../utils/id';

export const ticketRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

ticketRoutes.use('*', authMiddleware);

ticketRoutes.get('/', async (c) => {
  const user = c.get('user');
  const scope = c.req.query('scope');

  let sql = `
    SELECT t.*, e.full_name as employee_name, e.nik as employee_nik, d.name as department_name,
           ass.full_name as assigned_name
    FROM support_tickets t
    JOIN employees e ON t.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    LEFT JOIN employees ass ON t.assigned_to = ass.id
    WHERE 1=1
  `;
  const params: any[] = [];
  if (scope === 'mine' || user.role === 'employee') {
    sql += ` AND t.employee_id = ?`;
    params.push(user.employeeId);
  }
  sql += ` ORDER BY CASE WHEN t.status IN ('open','in_progress','waiting_employee') THEN 0 ELSE 1 END, t.updated_at DESC`;

  const rows = await c.env.DB.prepare(sql).bind(...params).all<any>();
  return c.json({ tickets: rows.results || [] });
});

ticketRoutes.get('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const ticket = await c.env.DB.prepare(
    `SELECT t.*, e.full_name as employee_name, e.nik as employee_nik, d.name as department_name
     FROM support_tickets t
     JOIN employees e ON t.employee_id = e.id
     LEFT JOIN departments d ON e.department_id = d.id
     WHERE t.id = ?`
  )
    .bind(id)
    .first<any>();
  if (!ticket) return c.json({ error: 'Tiket tidak ditemukan.' }, 404);
  if (user.role === 'employee' && ticket.employee_id !== user.employeeId) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  let msgSql = `SELECT * FROM ticket_messages WHERE ticket_id = ?`;
  if (user.role === 'employee') msgSql += ` AND is_internal_note = 0`;
  msgSql += ` ORDER BY created_at ASC`;
  const messages = await c.env.DB.prepare(msgSql).bind(id).all<any>();

  return c.json({ ticket, messages: messages.results || [] });
});

ticketRoutes.post('/', async (c) => {
  const user = c.get('user');
  if (!user.employeeId) return c.json({ error: 'Akun tidak terhubung ke karyawan.' }, 400);
  const body = await c.req.json();
  const subject = String(body.subject || '').trim();
  const description = String(body.description || '').trim();
  if (!subject || !description) return c.json({ error: 'Subjek dan detail kendala wajib diisi.' }, 400);

  const priority = ['low', 'normal', 'high', 'urgent'].includes(String(body.priority || ''))
    ? String(body.priority)
    : 'normal';
  const slaHours = priority === 'urgent' ? 4 : priority === 'high' ? 12 : 48;
  const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();
  const id = makeId('tkt');
  const ticketNo = `TKT-${new Date().toISOString().slice(0, 7).replace('-', '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  await c.env.DB.prepare(
    `INSERT INTO support_tickets (id, tenant_id, ticket_no, employee_id, category, priority, subject, description, status, sla_due_at)
     VALUES (?, 'default', ?, ?, ?, ?, ?, ?, 'open', ?)`
  )
    .bind(id, ticketNo, user.employeeId, body.category || 'hr', priority, subject, description, slaDueAt)
    .run();

  return c.json({ message: 'Tiket bantuan berhasil dikirim.', id, ticket_no: ticketNo }, 201);
});

ticketRoutes.post('/:id/reply', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const ticket = await c.env.DB.prepare(`SELECT * FROM support_tickets WHERE id = ?`).bind(id).first<any>();
  if (!ticket) return c.json({ error: 'Tiket tidak ditemukan.' }, 404);
  if (user.role === 'employee' && ticket.employee_id !== user.employeeId) return c.json({ error: 'Forbidden' }, 403);

  const body = await c.req.json();
  const message = String(body.message || '').trim();
  if (!message) return c.json({ error: 'Pesan balasan tidak boleh kosong.' }, 400);

  const emp = user.employeeId
    ? await c.env.DB.prepare(`SELECT full_name FROM employees WHERE id = ?`).bind(user.employeeId).first<any>()
    : null;
  const senderName = emp?.full_name || user.email || 'User';
  const isInternal = user.role !== 'employee' && body.is_internal_note ? 1 : 0;

  await c.env.DB.prepare(
    `INSERT INTO ticket_messages (id, ticket_id, sender_user_id, sender_name, message, is_internal_note)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(makeId('tmsg'), id, user.userId, senderName, message, isInternal)
    .run();

  const nextStatus =
    user.role === 'employee'
      ? 'in_progress'
      : body.status || (ticket.status === 'open' ? 'in_progress' : ticket.status);

  await c.env.DB.prepare(
    `UPDATE support_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
  )
    .bind(nextStatus, id)
    .run();

  return c.json({ message: 'Balasan terkirim.' });
});

ticketRoutes.put('/:id', requireRole(['owner_admin', 'manager', 'finance']), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const resolvedAt = body.status === 'resolved' || body.status === 'closed' ? new Date().toISOString() : null;
  await c.env.DB.prepare(
    `UPDATE support_tickets
     SET status = COALESCE(?, status),
         assigned_to = COALESCE(?, assigned_to),
         resolved_at = COALESCE(?, resolved_at),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(body.status ?? null, body.assigned_to ?? null, resolvedAt, id)
    .run();
  return c.json({ message: 'Status tiket diperbarui.' });
});
