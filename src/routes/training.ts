import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { getFile, putFile } from '../services/storage';
import { makeId } from '../utils/id';

export const trainingRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

trainingRoutes.use('*', authMiddleware);

function decodeBase64File(raw: string): { bytes: Uint8Array; contentType: string } | null {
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

// 1. Trainings & Enrollments
trainingRoutes.get('/', async (c) => {
  const user = c.get('user');
  const [trainingsRes, enrollRes] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM trainings ORDER BY COALESCE(start_date, created_at) DESC`).all<any>(),
    c.env.DB.prepare(
      `SELECT te.*, e.full_name, e.nik, d.name as department_name
       FROM training_enrollments te
       JOIN employees e ON te.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id`
    ).all<any>(),
  ]);

  const enrollments = enrollRes.results || [];
  const trainings = (trainingsRes.results || []).map((tr: any) => {
    const participants = enrollments.filter((en: any) => en.training_id === tr.id);
    const myEnrollment = user.employeeId
      ? participants.find((en: any) => en.employee_id === user.employeeId) || null
      : null;
    return {
      ...tr,
      participants: user.role === 'employee' ? [] : participants,
      participant_count: participants.length,
      completed_count: participants.filter((p: any) => p.status === 'completed').length,
      my_enrollment: myEnrollment,
    };
  });

  return c.json({ trainings });
});

trainingRoutes.post('/', requireRole(['owner_admin', 'manager']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const title = String(body.title || '').trim();
  if (!title) return c.json({ error: 'Judul pelatihan wajib diisi.' }, 400);

  const id = makeId('trn');
  await c.env.DB.prepare(
    `INSERT INTO trainings (id, tenant_id, title, provider, category, start_date, end_date, hours, location, description, status, created_by)
     VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      title,
      body.provider ? String(body.provider).trim() : null,
      body.category || 'technical',
      body.start_date || null,
      body.end_date || null,
      Number(body.hours || 0),
      body.location ? String(body.location).trim() : null,
      body.description ? String(body.description).trim() : null,
      body.status || 'planned',
      user.userId
    )
    .run();

  if (Array.isArray(body.employee_ids)) {
    for (const empId of body.employee_ids) {
      if (typeof empId === 'string' && empId.trim()) {
        await c.env.DB.prepare(
          `INSERT OR IGNORE INTO training_enrollments (id, tenant_id, training_id, employee_id, status) VALUES (?, 'default', ?, ?, 'enrolled')`
        )
          .bind(makeId('tenr'), id, empId.trim())
          .run();
      }
    }
  }

  return c.json({ message: 'Program pelatihan berhasil dibuat.', id }, 201);
});

trainingRoutes.put('/:id', requireRole(['owner_admin', 'manager']), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE trainings SET
      title = COALESCE(?, title),
      provider = COALESCE(?, provider),
      category = COALESCE(?, category),
      start_date = COALESCE(?, start_date),
      end_date = COALESCE(?, end_date),
      hours = COALESCE(?, hours),
      location = COALESCE(?, location),
      description = COALESCE(?, description),
      status = COALESCE(?, status)
     WHERE id = ?`
  )
    .bind(
      body.title ?? null,
      body.provider ?? null,
      body.category ?? null,
      body.start_date ?? null,
      body.end_date ?? null,
      body.hours !== undefined ? Number(body.hours) : null,
      body.location ?? null,
      body.description ?? null,
      body.status ?? null,
      id
    )
    .run();
  return c.json({ message: 'Pelatihan diperbarui.' });
});

trainingRoutes.delete('/:id', requireRole(['owner_admin']), async (c) => {
  await c.env.DB.prepare(`DELETE FROM trainings WHERE id = ?`).bind(c.req.param('id')).run();
  return c.json({ message: 'Pelatihan dihapus.' });
});

trainingRoutes.post('/:id/enroll', async (c) => {
  const user = c.get('user');
  const trainingId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const employeeIds: string[] = Array.isArray(body.employee_ids)
    ? body.employee_ids
    : body.employee_id
      ? [body.employee_id]
      : user.employeeId
        ? [user.employeeId]
        : [];

  if (user.role === 'employee' && employeeIds.some((eid) => eid !== user.employeeId)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  for (const empId of employeeIds) {
    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO training_enrollments (id, tenant_id, training_id, employee_id, status) VALUES (?, 'default', ?, ?, 'enrolled')`
    )
      .bind(makeId('tenr'), trainingId, empId)
      .run();
  }
  return c.json({ message: 'Peserta berhasil didaftarkan.' });
});

trainingRoutes.post('/:id/enrollments/:enrollmentId/status', requireRole(['owner_admin', 'manager']), async (c) => {
  const enrollmentId = c.req.param('enrollmentId');
  const body = await c.req.json();
  const status = body.status || 'completed';
  const completedAt = status === 'completed' ? new Date().toISOString().slice(0, 10) : null;
  await c.env.DB.prepare(
    `UPDATE training_enrollments SET status = ?, score = COALESCE(?, score), completed_at = COALESCE(?, completed_at), notes = COALESCE(?, notes) WHERE id = ?`
  )
    .bind(status, body.score !== undefined ? Number(body.score) : null, completedAt, body.notes ?? null, enrollmentId)
    .run();
  return c.json({ message: 'Status peserta diperbarui.' });
});

// 2. Employee Compliance Certifications
trainingRoutes.get('/certifications', async (c) => {
  const user = c.get('user');
  let sql = `
    SELECT ec.*, e.full_name, e.nik, d.name as department_name
    FROM employee_certifications ec
    JOIN employees e ON ec.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE 1=1
  `;
  const params: any[] = [];
  if (user.role === 'employee') {
    sql += ` AND ec.employee_id = ?`;
    params.push(user.employeeId);
  } else if (user.role === 'manager') {
    sql += ` AND (e.manager_id = ? OR e.id = ?)`;
    params.push(user.employeeId, user.employeeId);
  }
  sql += ` ORDER BY COALESCE(ec.expires_at, '9999-12-31') ASC`;
  const rows = await c.env.DB.prepare(sql).bind(...params).all<any>();
  return c.json({ certifications: rows.results || [] });
});

trainingRoutes.post('/certifications', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const employeeId = user.role === 'employee' ? user.employeeId : String(body.employee_id || user.employeeId || '').trim();
  const name = String(body.name || '').trim();
  if (!employeeId || !name) return c.json({ error: 'Karyawan dan nama sertifikat wajib diisi.' }, 400);

  const id = makeId('cert');
  let fileKey: string | null = null;
  if (typeof body.file_base64 === 'string' && body.file_base64.trim()) {
    const decoded = decodeBase64File(body.file_base64);
    if (decoded && decoded.bytes.byteLength > 0) {
      fileKey = `certifications/${employeeId}/${id}`;
      await putFile(c.env, { key: fileKey, data: decoded.bytes, contentType: decoded.contentType });
    }
  }

  await c.env.DB.prepare(
    `INSERT INTO employee_certifications (id, tenant_id, employee_id, name, issuing_org, credential_number, issued_date, expires_at, file_key, notes)
     VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      employeeId,
      name,
      body.issuing_org ? String(body.issuing_org).trim() : null,
      body.credential_number ? String(body.credential_number).trim() : null,
      body.issued_date || null,
      body.expires_at || null,
      fileKey,
      body.notes ? String(body.notes).trim() : null
    )
    .run();

  return c.json({ message: 'Sertifikasi berhasil disimpan.', id }, 201);
});

trainingRoutes.delete('/certifications/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT employee_id FROM employee_certifications WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Not found' }, 404);
  if (user.role === 'employee' && existing.employee_id !== user.employeeId) return c.json({ error: 'Forbidden' }, 403);
  await c.env.DB.prepare(`DELETE FROM employee_certifications WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Sertifikasi dihapus.' });
});

trainingRoutes.get('/certifications/:id/file', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(`SELECT file_key FROM employee_certifications WHERE id = ?`).bind(id).first<any>();
  if (!row?.file_key) return c.json({ error: 'File not found' }, 404);
  const file = await getFile(c.env, row.file_key);
  if (!file) return c.json({ error: 'File not found' }, 404);
  c.header('Content-Type', file.contentType || 'application/pdf');
  return c.body(file.data as any);
});
