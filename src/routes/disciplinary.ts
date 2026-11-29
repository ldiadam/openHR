import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { getFile, putFile } from '../services/storage';
import { makeId } from '../utils/id';

export const disciplinaryRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

disciplinaryRoutes.use('*', authMiddleware);

function decodeBase64Payload(raw: string): { bytes: Uint8Array; contentType: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let contentType = 'application/pdf';
  let b64 = trimmed;
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx > 0) {
    const mimeMatch = trimmed.slice(0, commaIdx).match(/:(.*?);/);
    if (mimeMatch) contentType = mimeMatch[1].toLowerCase();
    b64 = trimmed.slice(commaIdx + 1);
  }
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, contentType };
}

disciplinaryRoutes.get('/', async (c) => {
  const user = c.get('user');
  const employeeIdFilter = c.req.query('employee_id');
  const statusFilter = c.req.query('status');

  let sql = `
    SELECT w.*, e.full_name, e.nik, e.job_title, d.name as department_name,
           issuer.full_name as issued_by_name
    FROM employee_warnings w
    JOIN employees e ON w.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    LEFT JOIN users u ON w.issued_by = u.id
    LEFT JOIN employees issuer ON u.employee_id = issuer.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (user.role === 'employee') {
    sql += ` AND w.employee_id = ?`;
    params.push(user.employeeId);
  } else if (user.role === 'manager') {
    sql += ` AND (e.manager_id = ? OR e.id = ?)`;
    params.push(user.employeeId, user.employeeId);
  }

  if (employeeIdFilter) {
    sql += ` AND w.employee_id = ?`;
    params.push(employeeIdFilter);
  }
  if (statusFilter) {
    sql += ` AND w.status = ?`;
    params.push(statusFilter);
  }

  sql += ` ORDER BY w.issued_date DESC, w.created_at DESC`;
  const rows = await c.env.DB.prepare(sql).bind(...params).all<any>();
  const today = new Date().toISOString().slice(0, 10);
  const warnings = (rows.results || []).map((w: any) => ({
    ...w,
    effective_status:
      w.status === 'active' && w.expires_at && w.expires_at < today ? 'expired' : w.status,
  }));

  return c.json({ warnings });
});

disciplinaryRoutes.post('/', requireRole(['owner_admin', 'manager']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const employeeId = String(body.employee_id || '').trim();
  const level = ['verbal', 'sp1', 'sp2', 'sp3'].includes(String(body.level || '').toLowerCase())
    ? String(body.level).toLowerCase()
    : 'sp1';
  const category = String(body.category || 'conduct').trim();
  const title = String(body.title || '').trim();
  const incidentDate = String(body.incident_date || '').trim() || new Date().toISOString().slice(0, 10);
  const issuedDate = String(body.issued_date || '').trim() || new Date().toISOString().slice(0, 10);
  let expiresAt = body.expires_at ? String(body.expires_at).trim() : null;

  if (!employeeId || !title) {
    return c.json({ error: 'Karyawan dan judul pelanggaran wajib diisi.' }, 400);
  }

  // Default 6-month SP validity if not explicitly specified
  if (!expiresAt && level !== 'verbal') {
    const d = new Date(`${issuedDate}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      d.setMonth(d.getMonth() + 6);
      expiresAt = d.toISOString().slice(0, 10);
    }
  }

  const id = makeId('warn');
  let attachmentKey: string | null = null;
  if (typeof body.attachment_base64 === 'string' && body.attachment_base64.trim()) {
    const decoded = decodeBase64Payload(body.attachment_base64);
    if (decoded && decoded.bytes.byteLength > 0) {
      attachmentKey = `warnings/${employeeId}/${id}`;
      await putFile(c.env, { key: attachmentKey, data: decoded.bytes, contentType: decoded.contentType });
    }
  }

  await c.env.DB.prepare(
    `INSERT INTO employee_warnings (
      id, tenant_id, employee_id, level, category, title, incident_date, issued_date, expires_at,
      description, attachment_key, status, issued_by
    ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
  )
    .bind(
      id,
      employeeId,
      level,
      category,
      title,
      incidentDate,
      issuedDate,
      expiresAt,
      body.description ? String(body.description).trim() : null,
      attachmentKey,
      user.userId
    )
    .run();

  return c.json({ message: 'Catatan disipliner / SP berhasil diterbitkan.', id }, 201);
});

disciplinaryRoutes.put('/:id', requireRole(['owner_admin', 'manager']), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE employee_warnings
     SET status = COALESCE(?, status),
         expires_at = COALESCE(?, expires_at),
         description = COALESCE(?, description),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(body.status || null, body.expires_at ?? null, body.description ?? null, id)
    .run();
  return c.json({ message: 'Status disipliner diperbarui.' });
});

disciplinaryRoutes.delete('/:id', requireRole(['owner_admin']), async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare(`DELETE FROM employee_warnings WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Catatan disipliner dihapus.' });
});

disciplinaryRoutes.get('/:id/attachment', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(`SELECT attachment_key FROM employee_warnings WHERE id = ?`).bind(id).first<any>();
  if (!row?.attachment_key) return c.json({ error: 'Attachment not found' }, 404);
  const file = await getFile(c.env, row.attachment_key);
  if (!file) return c.json({ error: 'Attachment not found' }, 404);
  c.header('Content-Type', file.contentType || 'application/pdf');
  return c.body(file.data as any);
});
