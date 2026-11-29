import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { makeId } from '../utils/id';

export const shiftRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

shiftRoutes.use('*', authMiddleware);

// 1. Shift Patterns
shiftRoutes.get('/patterns', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT * FROM shift_patterns ORDER BY start_time ASC`).all<any>();
  return c.json({ patterns: rows.results || [] });
});

shiftRoutes.post('/patterns', requireRole(['owner_admin']), async (c) => {
  const body = await c.req.json();
  const { name, code, start_time, end_time, break_minutes } = body;

  if (!name || !code || !start_time || !end_time) {
    return c.json({ error: 'Nama, kode, jam mulai, dan jam selesai wajib diisi' }, 400);
  }

  const id = `shift-${Date.now()}`;
  await c.env.DB.prepare(
    `INSERT INTO shift_patterns (id, tenant_id, name, code, start_time, end_time, break_minutes)
     VALUES (?, 'default', ?, ?, ?, ?, ?)`
  )
    .bind(id, name, code, start_time, end_time, parseInt(break_minutes || '60', 10))
    .run();

  return c.json({ message: 'Pola shift berhasil ditambahkan', shiftId: id });
});

// Update Shift Pattern
shiftRoutes.put('/patterns/:id', requireRole(['owner_admin']), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const { name, code, start_time, end_time, break_minutes } = body;

  const existing = await c.env.DB.prepare(`SELECT * FROM shift_patterns WHERE id = ?`).bind(id).first<any>();
  if (!existing) {
    return c.json({ error: 'Pola shift tidak ditemukan' }, 404);
  }

  await c.env.DB.prepare(
    `UPDATE shift_patterns SET
      name = COALESCE(?, name),
      code = COALESCE(?, code),
      start_time = COALESCE(?, start_time),
      end_time = COALESCE(?, end_time),
      break_minutes = COALESCE(?, break_minutes),
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(
      name || null,
      code || null,
      start_time || null,
      end_time || null,
      break_minutes !== undefined ? parseInt(break_minutes, 10) : null,
      id
    )
    .run();

  return c.json({ message: 'Pola shift berhasil diperbarui.' });
});

// Delete Shift Pattern
shiftRoutes.delete('/patterns/:id', requireRole(['owner_admin']), async (c) => {
  const id = c.req.param('id');
  if (id === 'shift-reg') {
    return c.json({ error: 'Pola shift standar perusahaan tidak dapat dihapus.' }, 400);
  }

  await c.env.DB.prepare(`DELETE FROM shift_patterns WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Pola shift berhasil dihapus.' });
});

// 2. Weekly Roster Grid
shiftRoutes.get('/roster', async (c) => {
  const startDate = c.req.query('start_date'); // YYYY-MM-DD
  const endDate = c.req.query('end_date'); // YYYY-MM-DD

  if (!startDate || !endDate) {
    return c.json({ error: 'start_date dan end_date diperlukan' }, 400);
  }

  const roster = await c.env.DB.prepare(
    `SELECT er.*, e.nik, e.full_name, e.job_title, sp.name as shift_name, sp.start_time, sp.end_time
     FROM employee_rosters er
     JOIN employees e ON er.employee_id = e.id
     LEFT JOIN shift_patterns sp ON er.shift_pattern_id = sp.id
     WHERE er.date BETWEEN ? AND ?
     ORDER BY er.date ASC, e.nik ASC`
  )
    .bind(startDate, endDate)
    .all<any>();

  return c.json({ roster: roster.results || [] });
});

shiftRoutes.post('/roster/batch', requireRole(['owner_admin', 'manager']), async (c) => {
  const { assignments } = await c.req.json();
  if (!Array.isArray(assignments)) {
    return c.json({ error: 'Assignments array diperlukan' }, 400);
  }

  for (const item of assignments) {
    const id = `ros-${item.employee_id}-${item.date}`;
    await c.env.DB.prepare(
      `INSERT OR REPLACE INTO employee_rosters (id, tenant_id, employee_id, date, shift_pattern_id, is_off)
       VALUES (?, 'default', ?, ?, ?, ?)`
    )
      .bind(id, item.employee_id, item.date, item.shift_pattern_id || null, item.is_off ? 1 : 0)
      .run();
  }

  return c.json({ message: `Berhasil mengatur ${assignments.length} penugasan shift.` });
});

// 3. Overtime Requests (Lembur)
shiftRoutes.post('/overtime/requests', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { date, start_time, end_time, planned_hours, reason, is_holiday_or_rest_day } = body;

  const employeeId = body.employee_id || user.employeeId;
  if (!employeeId || !date || !start_time || !end_time || !planned_hours || !reason) {
    return c.json({ error: 'Mohon lengkapi formulir pengajuan lembur' }, 400);
  }

  const otId = `ot-${Date.now()}`;
  await c.env.DB.prepare(
    `INSERT INTO overtime_requests (
      id, tenant_id, employee_id, date, start_time, end_time, planned_hours, actual_hours, reason, is_holiday_or_rest_day, status
    ) VALUES (
      ?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, 'pending'
    )`
  )
    .bind(
      otId,
      employeeId,
      date,
      start_time,
      end_time,
      parseFloat(planned_hours),
      parseFloat(planned_hours), // defaults to planned hours until verified
      reason,
      is_holiday_or_rest_day ? 1 : 0
    )
    .run();

  return c.json({ message: 'Pengajuan lembur berhasil dikirim.', overtimeId: otId });
});

shiftRoutes.get('/overtime/requests', async (c) => {
  const user = c.get('user');

  let query = `
    SELECT ot.*, e.nik, e.full_name, e.job_title, d.name as department_name
    FROM overtime_requests ot
    JOIN employees e ON ot.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
  `;

  const params: any[] = [];
  const onlyMine = c.req.query('scope') === 'mine' || user.role === 'employee';
  if (onlyMine) {
    query += ` WHERE ot.employee_id = ?`;
    params.push(user.employeeId);
  } else if (user.role === 'manager') {
    query += ` WHERE (e.manager_id = ? OR e.id = ?)`;
    params.push(user.employeeId, user.employeeId);
  }

  query += ` ORDER BY ot.date DESC, ot.created_at DESC`;
  const rows = await c.env.DB.prepare(query).bind(...params).all<any>();

  return c.json({ requests: rows.results || [] });
});

shiftRoutes.post('/overtime/requests/:id/review', requireRole(['owner_admin', 'manager']), async (c) => {
  const otId = c.req.param('id');
  const user = c.get('user');
  const { status, note, actual_hours } = await c.req.json();

  if (!['approved', 'rejected'].includes(status)) {
    return c.json({ error: 'Status harus approved atau rejected' }, 400);
  }

  const ot = await c.env.DB.prepare(`SELECT * FROM overtime_requests WHERE id = ?`).bind(otId).first<any>();
  if (!ot) {
    return c.json({ error: 'Pengajuan lembur tidak ditemukan' }, 404);
  }

  const hoursToApprove = actual_hours !== undefined ? parseFloat(actual_hours) : ot.planned_hours;

  await c.env.DB.prepare(
    `UPDATE overtime_requests SET
      status = ?,
      actual_hours = ?,
      approved_by = ?,
      approved_at = CURRENT_TIMESTAMP,
      rejection_note = ?
     WHERE id = ?`
  )
    .bind(status, hoursToApprove, user.userId, note || null, otId)
    .run();

  return c.json({ message: `Pengajuan lembur berhasil di-${status}.` });
});

// 4. Rotating Shift Roster Generator
shiftRoutes.post('/generate-roster', requireRole(['owner_admin', 'manager']), async (c) => {
  const body = await c.req.json();
  const startDate = String(body.start_date || '').trim();
  const daysCount = Math.min(62, Math.max(1, parseInt(String(body.days_count || '7'), 10) || 7));
  const employeeIds: string[] = Array.isArray(body.employee_ids) ? body.employee_ids.filter(Boolean) : [];
  const rotationPatternIds: (string | null)[] = Array.isArray(body.rotation_pattern_ids)
    ? body.rotation_pattern_ids
    : [];

  if (!startDate || employeeIds.length === 0 || rotationPatternIds.length === 0) {
    return c.json({ error: 'Tanggal mulai, karyawan, dan urutan rotasi shift wajib diisi.' }, 400);
  }

  const baseDate = new Date(`${startDate}T00:00:00Z`);
  if (isNaN(baseDate.getTime())) {
    return c.json({ error: 'Format start_date tidak valid (YYYY-MM-DD).' }, 400);
  }

  let totalAssigned = 0;
  for (let empIdx = 0; empIdx < employeeIds.length; empIdx++) {
    const empId = employeeIds[empIdx];
    for (let day = 0; day < daysCount; day++) {
      const dt = new Date(baseDate.getTime() + day * 86400000);
      const dateStr = dt.toISOString().slice(0, 10);
      const slot = rotationPatternIds[(day + empIdx) % rotationPatternIds.length];
      const isOff = !slot || slot === 'OFF';
      const id = `ros-${empId}-${dateStr}`;
      await c.env.DB.prepare(
        `INSERT OR REPLACE INTO employee_rosters (id, tenant_id, employee_id, date, shift_pattern_id, is_off)
         VALUES (?, 'default', ?, ?, ?, ?)`
      )
        .bind(id, empId, dateStr, isOff ? null : slot, isOff ? 1 : 0)
        .run();
      totalAssigned++;
    }
  }

  return c.json({ message: `Berhasil generate ${totalAssigned} penugasan rotasi shift.`, totalAssigned });
});

// 5. Shift Swap Requests (Tukar Shift)
shiftRoutes.get('/swaps', async (c) => {
  const user = c.get('user');
  let sql = `
    SELECT s.*,
           req.full_name as requester_name, req.nik as requester_nik,
           tgt.full_name as target_name, tgt.nik as target_nik
    FROM shift_swap_requests s
    JOIN employees req ON s.requester_id = req.id
    JOIN employees tgt ON s.target_employee_id = tgt.id
    WHERE 1=1
  `;
  const params: any[] = [];
  if (user.role === 'employee' && user.employeeId) {
    sql += ` AND (s.requester_id = ? OR s.target_employee_id = ?)`;
    params.push(user.employeeId, user.employeeId);
  }
  sql += ` ORDER BY s.created_at DESC`;
  const rows = await c.env.DB.prepare(sql).bind(...params).all<any>();
  return c.json({ swaps: rows.results || [] });
});

shiftRoutes.post('/swaps', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const requesterId = body.requester_id && user.role !== 'employee' ? body.requester_id : user.employeeId;
  const targetEmployeeId = String(body.target_employee_id || '').trim();
  const requesterDate = String(body.requester_date || '').trim();
  const targetDate = String(body.target_date || requesterDate).trim();

  if (!requesterId || !targetEmployeeId || !requesterDate) {
    return c.json({ error: 'Pengaju, rekan pengganti, dan tanggal shift wajib diisi.' }, 400);
  }
  if (requesterId === targetEmployeeId) {
    return c.json({ error: 'Tidak dapat bertukar shift dengan diri sendiri.' }, 400);
  }

  const id = makeId('swp');
  await c.env.DB.prepare(
    `INSERT INTO shift_swap_requests (
      id, tenant_id, requester_id, target_employee_id, requester_date, target_date, reason, target_status, hr_status
    ) VALUES (?, 'default', ?, ?, ?, ?, ?, 'pending', 'pending')`
  )
    .bind(id, requesterId, targetEmployeeId, requesterDate, targetDate, body.reason || null)
    .run();

  return c.json({ message: 'Permintaan tukar shift dikirim ke rekan kerja.', id }, 201);
});

shiftRoutes.post('/swaps/:id/respond', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const swap = await c.env.DB.prepare(`SELECT * FROM shift_swap_requests WHERE id = ?`).bind(id).first<any>();
  if (!swap) return c.json({ error: 'Permintaan tukar shift tidak ditemukan.' }, 404);
  if (user.role === 'employee' && swap.target_employee_id !== user.employeeId) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json();
  const action = body.action === 'accepted' ? 'accepted' : 'declined';
  await c.env.DB.prepare(`UPDATE shift_swap_requests SET target_status = ? WHERE id = ?`)
    .bind(action, id)
    .run();
  return c.json({ message: `Permintaan tukar shift di-${action}.` });
});

shiftRoutes.post('/swaps/:id/review', requireRole(['owner_admin', 'manager']), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const swap = await c.env.DB.prepare(`SELECT * FROM shift_swap_requests WHERE id = ?`).bind(id).first<any>();
  if (!swap) return c.json({ error: 'Permintaan tukar shift tidak ditemukan.' }, 404);

  const body = await c.req.json();
  if (!['approved', 'rejected'].includes(body.status)) {
    return c.json({ error: 'Status harus approved atau rejected.' }, 400);
  }

  if (body.status === 'approved') {
    // Swap employee_rosters entries between requester & target if present
    const [reqRoster, tgtRoster] = await Promise.all([
      c.env.DB.prepare(`SELECT * FROM employee_rosters WHERE employee_id = ? AND date = ?`)
        .bind(swap.requester_id, swap.requester_date)
        .first<any>(),
      c.env.DB.prepare(`SELECT * FROM employee_rosters WHERE employee_id = ? AND date = ?`)
        .bind(swap.target_employee_id, swap.target_date)
        .first<any>(),
    ]);

    if (reqRoster || tgtRoster) {
      await c.env.DB.prepare(
        `INSERT OR REPLACE INTO employee_rosters (id, tenant_id, employee_id, date, shift_pattern_id, is_off)
         VALUES (?, 'default', ?, ?, ?, ?)`
      )
        .bind(
          `ros-${swap.requester_id}-${swap.requester_date}`,
          swap.requester_id,
          swap.requester_date,
          tgtRoster?.shift_pattern_id ?? null,
          tgtRoster ? tgtRoster.is_off : 0
        )
        .run();

      await c.env.DB.prepare(
        `INSERT OR REPLACE INTO employee_rosters (id, tenant_id, employee_id, date, shift_pattern_id, is_off)
         VALUES (?, 'default', ?, ?, ?, ?)`
      )
        .bind(
          `ros-${swap.target_employee_id}-${swap.target_date}`,
          swap.target_employee_id,
          swap.target_date,
          reqRoster?.shift_pattern_id ?? null,
          reqRoster ? reqRoster.is_off : 0
        )
        .run();
    }
  }

  await c.env.DB.prepare(
    `UPDATE shift_swap_requests SET hr_status = ?, reviewed_by = ? WHERE id = ?`
  )
    .bind(body.status, user.userId, id)
    .run();

  return c.json({ message: `Tukar shift berhasil di-${body.status}.` });
});
