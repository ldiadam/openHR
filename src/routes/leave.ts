import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { sendEmailInBackground } from '../services/smtp';
import { getLeaveStatusEmail } from '../services/email-templates';
import { getFile, putFile } from '../services/storage';
import { makeId } from '../utils/id';
import {
  ADMIN_CLASH_FLAGS,
  DEPT_HEAD_FLAGS,
  applyApprovalSideEffects,
  auditLeaveAction,
  canTransition,
  findLeaveConflicts,
  formatDDMMYY,
  isOpenStatus,
  letterheadGaps,
  loadLetterhead,
  nextReferenceNo,
  parseFlags,
  workingDaySlaDueAt,
  type LeaveStatus,
} from '../services/leave-workflow';
import { loadLeaveFormTemplate } from '../services/form-templates';
import { getEmployeeLevelContext, hasLevelBypassOnly } from '../services/employee-levels';
import { triggerWebhookInBackground } from '../services/outbound-webhooks';

export const leaveRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

leaveRoutes.use('*', authMiddleware);

// 1. Leave Types (Bilingual + Full CRUD)
leaveRoutes.get('/types', async (c) => {
  const includeInactive = c.req.query('includeInactive') === '1' || c.req.query('includeInactive') === 'true';
  const sql = includeInactive
    ? `SELECT * FROM leave_types ORDER BY COALESCE(sort_order, 100) ASC, name ASC`
    : `SELECT * FROM leave_types WHERE COALESCE(is_active, 1) = 1 ORDER BY COALESCE(sort_order, 100) ASC, name ASC`;
  const rows = await c.env.DB.prepare(sql).all<any>();
  return c.json({ leaveTypes: rows.results || [] });
});

leaveRoutes.post('/types', requireRole(['owner_admin']), async (c) => {
  const body = await c.req.json();
  const rawCode = String(body.code || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  const nameId = String(body.name_id || body.name || '').trim();
  const nameEn = String(body.name_en || body.name || nameId).trim();
  const name = nameId || nameEn;
  const description = body.description ? String(body.description).trim() : null;
  const defaultDays = Math.max(0, Number(body.default_days ?? 0) || 0);
  const requiresAttachment = body.requires_attachment ? 1 : 0;
  const isPaid = body.is_paid === false || body.is_paid === 0 ? 0 : 1;
  const isActive = body.is_active === false || body.is_active === 0 ? 0 : 1;
  const sortOrder = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 100;

  if (!rawCode || !name) {
    return c.json({ error: 'Kode dan nama jenis cuti wajib diisi / Leave type code and name are required' }, 400);
  }

  const existing = await c.env.DB.prepare(`SELECT id FROM leave_types WHERE LOWER(code) = ?`).bind(rawCode).first<any>();
  if (existing) {
    return c.json({ error: `Kode jenis cuti "${rawCode}" sudah digunakan / Code "${rawCode}" already exists` }, 409);
  }

  const id = `lt-${rawCode}-${Date.now().toString(36)}`;
  await c.env.DB.prepare(
    `INSERT INTO leave_types (id, tenant_id, code, name, name_id, name_en, description, default_days, requires_attachment, is_paid, is_active, sort_order)
     VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, rawCode, name, nameId || name, nameEn || name, description, defaultDays, requiresAttachment, isPaid, isActive, sortOrder)
    .run();

  const created = await c.env.DB.prepare(`SELECT * FROM leave_types WHERE id = ?`).bind(id).first<any>();
  return c.json({ message: 'Jenis cuti berhasil ditambahkan / Leave type created', leaveType: created }, 201);
});

leaveRoutes.put('/types/:id', requireRole(['owner_admin']), async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM leave_types WHERE id = ?`).bind(id).first<any>();
  if (!existing) {
    return c.json({ error: 'Jenis cuti tidak ditemukan / Leave type not found' }, 404);
  }

  const body = await c.req.json();
  const rawCode = body.code !== undefined
    ? String(body.code).trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
    : existing.code;
  const nameId = body.name_id !== undefined ? String(body.name_id).trim() : (existing.name_id || existing.name);
  const nameEn = body.name_en !== undefined ? String(body.name_en).trim() : (existing.name_en || existing.name);
  const name = nameId || nameEn || existing.name;
  const description = body.description !== undefined ? (String(body.description).trim() || null) : existing.description;
  const defaultDays = body.default_days !== undefined ? Math.max(0, Number(body.default_days) || 0) : existing.default_days;
  const requiresAttachment = body.requires_attachment !== undefined ? (body.requires_attachment ? 1 : 0) : existing.requires_attachment;
  const isPaid = body.is_paid !== undefined ? (body.is_paid ? 1 : 0) : existing.is_paid;
  const isActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : (existing.is_active ?? 1);
  const sortOrder = body.sort_order !== undefined && Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : (existing.sort_order ?? 100);

  if (!rawCode || !name) {
    return c.json({ error: 'Kode dan nama jenis cuti wajib diisi / Leave type code and name are required' }, 400);
  }

  if (rawCode !== existing.code) {
    const dup = await c.env.DB.prepare(`SELECT id FROM leave_types WHERE LOWER(code) = ? AND id != ?`).bind(rawCode, id).first<any>();
    if (dup) {
      return c.json({ error: `Kode "${rawCode}" sudah digunakan / Code "${rawCode}" already exists` }, 409);
    }
  }

  await c.env.DB.prepare(
    `UPDATE leave_types
     SET code = ?, name = ?, name_id = ?, name_en = ?, description = ?,
         default_days = ?, requires_attachment = ?, is_paid = ?, is_active = ?, sort_order = ?
     WHERE id = ?`
  )
    .bind(rawCode, name, nameId || name, nameEn || name, description, defaultDays, requiresAttachment, isPaid, isActive, sortOrder, id)
    .run();

  const updated = await c.env.DB.prepare(`SELECT * FROM leave_types WHERE id = ?`).bind(id).first<any>();
  return c.json({ message: 'Jenis cuti berhasil diperbarui / Leave type updated', leaveType: updated });
});

leaveRoutes.delete('/types/:id', requireRole(['owner_admin']), async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM leave_types WHERE id = ?`).bind(id).first<any>();
  if (!existing) {
    return c.json({ error: 'Jenis cuti tidak ditemukan / Leave type not found' }, 404);
  }

  const reqCount = await c.env.DB.prepare(`SELECT COUNT(*) as cnt FROM leave_requests WHERE leave_type_id = ?`).bind(id).first<any>();
  if ((reqCount?.cnt || 0) > 0) {
    return c.json(
      { error: 'Jenis cuti sudah dipakai di riwayat pengajuan. Nonaktifkan saja alih-alih menghapus. / Leave type is referenced by existing requests; deactivate it instead.' },
      409
    );
  }

  await c.env.DB.prepare(`DELETE FROM leave_balances WHERE leave_type_id = ?`).bind(id).run();
  await c.env.DB.prepare(`DELETE FROM leave_types WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Jenis cuti berhasil dihapus / Leave type deleted' });
});

// 2. Holiday Calendar (Indonesian National + Company)
leaveRoutes.get('/holidays', async (c) => {
  const year = c.req.query('year') || '2026';
  const holidays = await c.env.DB.prepare(
    `SELECT * FROM holidays WHERE year = ? ORDER BY date ASC`
  )
    .bind(parseInt(year, 10))
    .all<any>();

  return c.json({ year, holidays: holidays.results || [] });
});

function isJointHolidayName(name: string): boolean {
  return /\bjoin(?:t)?\b|cuti\s*bersama|collective\s*leave/i.test(name);
}

leaveRoutes.post('/holidays', requireRole(['owner_admin']), async (c) => {
  const body = await c.req.json();
  const { name, date, type, branch_id, is_cuti_bersama_deducts_leave } = body;

  if (!name || !date || !type) {
    return c.json({ error: 'Nama, tanggal, dan jenis libur wajib diisi' }, 400);
  }

  const autoJoint = isJointHolidayName(String(name));
  const resolvedType = autoJoint && type === 'national' ? 'cuti_bersama' : type;
  const resolvedDeduct =
    is_cuti_bersama_deducts_leave !== undefined
      ? is_cuti_bersama_deducts_leave
        ? 1
        : 0
      : autoJoint
        ? 1
        : 0;

  const year = parseInt(date.substring(0, 4), 10);
  const id = `hol-${Date.now()}`;

  await c.env.DB.prepare(
    `INSERT INTO holidays (id, tenant_id, name, date, type, branch_id, year, is_cuti_bersama_deducts_leave)
     VALUES (?, 'default', ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      name,
      date,
      resolvedType,
      branch_id || null,
      year,
      resolvedDeduct
    )
    .run();

  return c.json({ message: 'Hari libur berhasil ditambahkan', holidayId: id });
});

function unescapeIcsText(raw: string): string {
  return raw
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseIcsDate(raw: string): string | null {
  const val = raw.trim();
  const m = val.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export function parseIcsHolidays(
  icsText: string,
  filterYear?: number
): Array<{ date: string; name: string; type: 'national' | 'cuti_bersama' }> {
  // Unfold RFC 5545 continuation lines
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const events: Array<{ date: string; name: string; type: 'national' | 'cuti_bersama' }> = [];
  let inEvent = false;
  let summary = '';
  let dtStart = '';
  let dtEnd = '';
  let isAllDay = false;

  const pushEvent = () => {
    if (!summary || !dtStart) return;
    const startISO = parseIcsDate(dtStart);
    if (!startISO) return;

    const endISO = dtEnd ? parseIcsDate(dtEnd) : null;
    const dates: string[] = [startISO];

    if (endISO && endISO > startISO) {
      const startMs = Date.parse(`${startISO}T00:00:00Z`);
      const endMs = Date.parse(`${endISO}T00:00:00Z`);
      const dayMs = 86_400_000;
      const spanDays = Math.min(14, Math.round((endMs - startMs) / dayMs));
      const limit = isAllDay ? spanDays : Math.max(1, spanDays);
      for (let i = 1; i < limit; i++) {
        dates.push(new Date(startMs + i * dayMs).toISOString().slice(0, 10));
      }
    }

    const type: 'national' | 'cuti_bersama' = isJointHolidayName(summary)
      ? 'cuti_bersama'
      : 'national';

    for (const d of dates) {
      const yr = parseInt(d.slice(0, 4), 10);
      if (filterYear && yr !== filterYear) continue;
      events.push({ date: d, name: summary, type });
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === 'BEGIN:VEVENT') {
      inEvent = true;
      summary = '';
      dtStart = '';
      dtEnd = '';
      isAllDay = false;
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      if (inEvent) pushEvent();
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx).toUpperCase();
    const valPart = line.slice(colonIdx + 1);
    const propName = keyPart.split(';')[0];

    if (propName === 'SUMMARY') {
      summary = unescapeIcsText(valPart);
    } else if (propName === 'DTSTART') {
      dtStart = valPart.trim();
      if (keyPart.includes('VALUE=DATE') || /^\d{8}$/.test(dtStart)) {
        isAllDay = true;
      }
    } else if (propName === 'DTEND') {
      dtEnd = valPart.trim();
    }
  }

  // Sort by date ascending and deduplicate exact (date, name)
  const seen = new Set<string>();
  return events
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((ev) => {
      const k = `${ev.date}|${ev.name.toLowerCase()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

leaveRoutes.post('/holidays/import-ics', requireRole(['owner_admin']), async (c) => {
  const body = await c.req.json().catch(() => ({} as any));
  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
  const rawContent = typeof body.ics_content === 'string' ? body.ics_content : '';
  const filterYear = body.year ? parseInt(String(body.year), 10) : undefined;
  const preview = Boolean(body.preview);
  const deductLeave = body.is_cuti_bersama_deducts_leave === false ? 0 : 1;

  let icsText = rawContent;
  if (!icsText && rawUrl) {
    const normalizedUrl = rawUrl.replace(/^webcal:\/\//i, 'https://');
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      return c.json({ error: 'URL ICS harus menggunakan http://, https://, atau webcal://' }, 400);
    }
    try {
      const resp = await fetch(normalizedUrl, {
        headers: { Accept: 'text/calendar, text/plain, */*' },
      });
      if (!resp.ok) {
        return c.json({ error: `Gagal mengunduh file ICS (HTTP ${resp.status})` }, 400);
      }
      icsText = await resp.text();
    } catch (err: any) {
      return c.json({ error: `Gagal mengambil URL ICS: ${err?.message || 'Network error'}` }, 400);
    }
  }

  if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
    return c.json({ error: 'Konten ICS tidak valid (tidak ditemukan BEGIN:VCALENDAR).' }, 400);
  }

  const parsed = Array.isArray(body.items) && body.items.length > 0
    ? body.items
        .filter((it: any) => it?.date && it?.name)
        .map((it: any) => {
          const cleanName = String(it.name).trim();
          const autoJoint = isJointHolidayName(cleanName);
          return {
            date: String(it.date).slice(0, 10),
            name: cleanName,
            type: it.type === 'cuti_bersama' || autoJoint ? 'cuti_bersama' : 'national',
          };
        })
    : parseIcsHolidays(icsText, filterYear);

  const existingRows = await c.env.DB.prepare(`SELECT date, name FROM holidays`).all<any>();
  const existingKeys = new Set(
    (existingRows.results || []).map((r: any) => `${r.date}|${String(r.name || '').toLowerCase()}`)
  );
  const existingDates = new Set((existingRows.results || []).map((r: any) => r.date));

  if (preview) {
    return c.json({
      totalParsed: parsed.length,
      events: parsed.map((ev: any) => ({
        ...ev,
        exists: existingKeys.has(`${ev.date}|${ev.name.toLowerCase()}`) || existingDates.has(ev.date),
      })),
    });
  }

  let importedCount = 0;
  let skippedCount = 0;
  const baseTs = Date.now();
  let idx = 0;

  for (const ev of parsed) {
    const key = `${ev.date}|${ev.name.toLowerCase()}`;
    if (existingKeys.has(key) || existingDates.has(ev.date)) {
      skippedCount += 1;
      continue;
    }
    const yr = parseInt(ev.date.slice(0, 4), 10);
    const id = `hol-${baseTs}-${idx++}`;
    await c.env.DB.prepare(
      `INSERT INTO holidays (id, tenant_id, name, date, type, branch_id, year, is_cuti_bersama_deducts_leave)
       VALUES (?, 'default', ?, ?, ?, NULL, ?, ?)`
    )
      .bind(id, ev.name, ev.date, ev.type, yr, ev.type === 'cuti_bersama' ? deductLeave : 0)
      .run();
    existingKeys.add(key);
    existingDates.add(ev.date);
    importedCount += 1;
  }

  return c.json({
    message: `${importedCount} hari libur diimpor${skippedCount > 0 ? ` (${skippedCount} duplikat dilewati)` : ''}.`,
    importedCount,
    skippedCount,
  });
});

leaveRoutes.put('/holidays/:id', requireRole(['owner_admin']), async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM holidays WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Hari libur tidak ditemukan' }, 404);

  const body = await c.req.json().catch(() => ({} as any));
  const name = body.name != null ? String(body.name).trim() : existing.name;
  const date = body.date != null ? String(body.date).slice(0, 10) : existing.date;
  const type = body.type != null ? String(body.type) : existing.type;
  const deduct =
    body.is_cuti_bersama_deducts_leave !== undefined
      ? body.is_cuti_bersama_deducts_leave
        ? 1
        : 0
      : Number(existing.is_cuti_bersama_deducts_leave || 0);

  if (!name || !date || !type) {
    return c.json({ error: 'Nama, tanggal, dan jenis libur wajib diisi' }, 400);
  }

  const year = parseInt(date.substring(0, 4), 10);
  await c.env.DB.prepare(
    `UPDATE holidays SET name = ?, date = ?, type = ?, year = ?, is_cuti_bersama_deducts_leave = ? WHERE id = ?`
  )
    .bind(name, date, type, year, deduct, id)
    .run();

  return c.json({ message: 'Hari libur diperbarui' });
});

leaveRoutes.delete('/holidays/:id', requireRole(['owner_admin']), async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT id FROM holidays WHERE id = ?`).bind(id).first();
  if (!existing) return c.json({ error: 'Hari libur tidak ditemukan' }, 404);
  await c.env.DB.prepare(`DELETE FROM holidays WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Hari libur dihapus' });
});

// 3. Employee Leave Balances
leaveRoutes.get('/balances', async (c) => {
  const user = c.get('user');
  const targetEmpId = c.req.query('employee_id') || user.employeeId;

  if (user.role === 'employee' && targetEmpId !== user.employeeId) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const rows = await c.env.DB.prepare(
    `SELECT lb.*, lt.name as leave_type_name, lt.name_id as leave_type_name_id, lt.name_en as leave_type_name_en, lt.code as leave_type_code, lt.is_paid
     FROM leave_balances lb
     JOIN leave_types lt ON lb.leave_type_id = lt.id
     WHERE lb.employee_id = ?
     ORDER BY COALESCE(lt.sort_order, 100) ASC, lt.name ASC`
  )
    .bind(targetEmpId)
    .all<any>();

  return c.json({ balances: rows.results || [] });
});

// 4. Adjust Balance (HR only, with logged reason)
leaveRoutes.post('/adjust-balance', requireRole(['owner_admin']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { employee_id, leave_type_id, adjustment_days, reason } = body;

  if (!employee_id || !leave_type_id || adjustment_days === undefined || !reason) {
    return c.json({ error: 'Karyawan, jenis cuti, jumlah hari, dan alasan wajib diisi' }, 400);
  }

  // Resolve employee by id or nik
  let targetEmpId = employee_id;
  const emp = await c.env.DB.prepare('SELECT id FROM employees WHERE id = ? OR nik = ?').bind(employee_id, employee_id).first<any>();
  if (emp) {
    targetEmpId = emp.id;
  }

  const balance = await c.env.DB.prepare(
    `SELECT * FROM leave_balances WHERE employee_id = ? AND leave_type_id = ?`
  )
    .bind(targetEmpId, leave_type_id)
    .first<any>();

  const currentTotal = balance ? balance.total_entitled : 12;
  const currentRemaining = balance ? balance.remaining_days : 12;
  const currentUsed = balance ? balance.used_days : 0;
  const newRemaining = currentRemaining + parseFloat(adjustment_days);

  if (balance) {
    await c.env.DB.prepare(
      `UPDATE leave_balances SET
        remaining_days = ?,
        adjusted_days = adjusted_days + ?,
        adjustment_reason = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
      .bind(newRemaining, parseFloat(adjustment_days), reason, balance.id)
      .run();
  } else {
    await c.env.DB.prepare(
      `INSERT INTO leave_balances (
        id, tenant_id, employee_id, leave_type_id, year,
        total_entitled, used_days, remaining_days, adjusted_days, adjustment_reason
      ) VALUES (
        ?, 'default', ?, ?, 2026,
        ?, ?, ?, ?, ?
      )`
    )
      .bind(
        `bal-${targetEmpId}-${leave_type_id}`,
        targetEmpId,
        leave_type_id,
        currentTotal,
        currentUsed,
        newRemaining,
        parseFloat(adjustment_days),
        reason
      )
      .run();
  }

  // Audit Log
  await c.env.DB.prepare(
    `INSERT INTO audit_logs (id, tenant_id, user_id, action, entity_type, entity_id, new_values)
     VALUES (?, 'default', ?, 'ADJUST_LEAVE_BALANCE', 'leave_balances', ?, ?)`
  )
    .bind(
      makeId('aud'),
      user.userId,
      employee_id,
      JSON.stringify({ leave_type_id, adjustment_days, reason, newRemaining })
    )
    .run();

  return c.json({ message: 'Saldo cuti berhasil disesuaikan', newRemaining });
});

// 5. Submit Leave Request
leaveRoutes.post('/requests', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { leave_type_id, start_date, end_date, total_days, reason, attachment_key } = body;

  const employeeId = body.employee_id || user.employeeId;
  if (!employeeId || !leave_type_id || !start_date || !end_date || !total_days || !reason) {
    return c.json({ error: 'Mohon lengkapi semua field formulir pengajuan cuti' }, 400);
  }

  if (end_date < start_date) {
    return c.json({ error: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' }, 400);
  }

  // Validate balance if annual leave
  const lt = await c.env.DB.prepare(`SELECT * FROM leave_types WHERE id = ?`).bind(leave_type_id).first<any>();
  if (lt && lt.code === 'annual') {
    const bal = await c.env.DB.prepare(
      `SELECT remaining_days FROM leave_balances WHERE employee_id = ? AND leave_type_id = ?`
    )
      .bind(employeeId, leave_type_id)
      .first<any>();

    if (bal && bal.remaining_days < parseFloat(total_days)) {
      return c.json({
        error: `Saldo cuti tahunan tidak mencukupi (Tersisa: ${bal.remaining_days} hari, diajukan: ${total_days} hari)`,
      }, 400);
    }
  }

  const reqId = `lvr-${Date.now()}`;

  let savedAttachmentKey = attachment_key || null;
  if (typeof body.attachment_base64 === 'string' && body.attachment_base64.length > 0) {
    savedAttachmentKey = `leave/${employeeId}/${reqId}-${Date.now()}`;
    const raw = body.attachment_base64.includes(',')
      ? body.attachment_base64.split(',').pop() || ''
      : body.attachment_base64;
    const binary = atob(raw);
    const bytes = Uint8Array.from(binary, (char: string) => char.charCodeAt(0));
    await putFile(c.env, {
      key: savedAttachmentKey,
      data: bytes,
      contentType: body.attachment_mime || 'image/jpeg',
    });
  }

  await c.env.DB.prepare(
    `INSERT INTO leave_requests (
      id, tenant_id, employee_id, leave_type_id, start_date, end_date, total_days, reason, attachment_key, status
    ) VALUES (
      ?, 'default', ?, ?, ?, ?, ?, ?, ?, 'pending'
    )`
  )
    .bind(
      reqId,
      employeeId,
      leave_type_id,
      start_date,
      end_date,
      parseFloat(total_days),
      reason,
      savedAttachmentKey
    )
    .run();

  return c.json({ message: 'Pengajuan cuti berhasil diajukan dan menunggu persetujuan.', requestId: reqId });
});

// 5b. Serve leave attachment (self or HR/manager/finance)
leaveRoutes.get('/requests/:id/attachment', async (c) => {
  const user = c.get('user');
  const req = await c.env.DB.prepare(`SELECT * FROM leave_requests WHERE id = ?`)
    .bind(c.req.param('id'))
    .first<any>();

  if (!req || !req.attachment_key) return c.json({ error: 'Lampiran tidak ditemukan' }, 404);
  if (user.role === 'employee' && user.employeeId !== req.employee_id) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const stored = await getFile(c.env, req.attachment_key);
  if (!stored) return c.json({ error: 'File fisik tidak ditemukan' }, 404);

  c.header('Content-Type', stored.contentType || 'application/octet-stream');
  c.header('Content-Disposition', 'inline');
  return c.body(stored.data as any);
});

// 6. List Leave Requests (Approval Inbox)
leaveRoutes.get('/requests', async (c) => {
  const user = c.get('user');

  let query = `
    SELECT lr.*, e.nik, e.full_name, e.job_title, d.name as department_name,
           lt.name as leave_type_name, lt.name_id as leave_type_name_id, lt.name_en as leave_type_name_en, lt.code as leave_type_code
    FROM leave_requests lr
    JOIN employees e ON lr.employee_id = e.id
    JOIN leave_types lt ON lr.leave_type_id = lt.id
    LEFT JOIN departments d ON e.department_id = d.id
  `;

  const params: any[] = [];
  const onlyMine = c.req.query('scope') === 'mine' || user.role === 'employee';
  if (onlyMine) {
    query += ` WHERE lr.employee_id = ?`;
    params.push(user.employeeId);
  } else if (user.role === 'manager') {
    query += ` WHERE (e.manager_id = ? OR e.id = ?)`;
    params.push(user.employeeId, user.employeeId);
  }

  query += ` ORDER BY lr.created_at DESC`;
  const rows = await c.env.DB.prepare(query).bind(...params).all<any>();

  return c.json({ requests: rows.results || [] });
});

// 7. Approve / Reject Leave Request (Updates balance + updates attendance!)
leaveRoutes.post('/requests/:id/review', requireRole(['owner_admin', 'manager']), async (c) => {
  const reqId = c.req.param('id');
  const user = c.get('user');
  const { status, note } = await c.req.json();

  if (!['approved', 'rejected'].includes(status)) {
    return c.json({ error: 'Status harus approved atau rejected' }, 400);
  }

  const req = await c.env.DB.prepare(
    `SELECT lr.*, e.full_name, e.personal_email, e.company_email, lt.name as leave_type_name, lt.code as leave_type_code
     FROM leave_requests lr
     JOIN employees e ON lr.employee_id = e.id
     JOIN leave_types lt ON lr.leave_type_id = lt.id
     WHERE lr.id = ?`
  )
    .bind(reqId)
    .first<any>();

  if (!req) {
    return c.json({ error: 'Pengajuan cuti tidak ditemukan' }, 404);
  }

  await c.env.DB.prepare(
    `UPDATE leave_requests SET
      status = ?,
      approved_by = ?,
      approved_at = CURRENT_TIMESTAMP,
      rejection_note = ?
     WHERE id = ?`
  )
    .bind(status, user.userId, note || null, reqId)
    .run();

  if (status === 'approved') {
    // Balance deduction and attendance backfill live in the workflow service so
    // the multi-stage approval, an override and this legacy route all agree.
    await applyApprovalSideEffects(c.env, req);
  }

  // Send Email Notification
  const reviewer = await c.env.DB.prepare(`SELECT full_name FROM employees WHERE id = ?`)
    .bind(user.employeeId)
    .first<any>();
  const reviewerName = reviewer?.full_name || user.email;

  const emailTarget = req.company_email || req.personal_email;
  if (emailTarget) {
    const comp = await c.env.DB.prepare(
      `SELECT name, legal_name, custom_domain FROM companies LIMIT 1`
    ).first<any>();
    const appUrl = comp?.custom_domain
      ? (comp.custom_domain.startsWith('http') ? comp.custom_domain : `https://${comp.custom_domain}`)
      : (c.env.APP_URL || undefined);
    const emailData = getLeaveStatusEmail({
      employeeName: req.full_name,
      leaveType: req.leave_type_name,
      startDate: req.start_date,
      endDate: req.end_date,
      totalDays: req.total_days,
      status: status as any,
      reviewerName,
      note,
      appUrl,
      companyName: comp?.legal_name || comp?.name,
    });
    sendEmailInBackground(c, c.env, {
      to: emailTarget,
      subject: `Pengajuan cuti ${status === 'approved' ? 'disetujui' : 'ditolak'} (Leave ${status === 'approved' ? 'approved' : 'rejected'})`,
      text: emailData.text,
      html: emailData.html,
      type: 'leave_status',
    });
  }

  return c.json({ message: `Pengajuan cuti berhasil di-${status}.` });
});

/* ------------------------------------------------------------------ */
/* Multi-stage leave application                                       */
/*                                                                     */
/* Company identity is read from the companies table and the department */
/* and leave-type choices come from their own tables. Nothing in this   */
/* section describes a particular organisation.                        */
/* ------------------------------------------------------------------ */

const LEAVE_APPLICATION_SELECT = `
  SELECT lr.*,
         e.full_name, e.nik, e.job_title, e.manager_id,
         d.name AS employee_department_name,
         lt.name AS leave_type_name,
         lt.name_id AS leave_type_name_id,
         lt.name_en AS leave_type_name_en
  FROM leave_requests lr
  JOIN employees e ON e.id = lr.employee_id
  LEFT JOIN departments d ON e.department_id = d.id
  LEFT JOIN leave_types lt ON lr.leave_type_id = lt.id
`;

/** Roles allowed to act at each stage, given how this app maps its roles. */
function stageRights(user: { role: string }, request: any) {
  const isAdmin = user.role === 'owner_admin';
  const isDeptHead = user.role === 'manager';
  return {
    canAdminCheck: isAdmin && ['pending', 'submitted', 'pending_administrator'].includes(request.status),
    canDeptHeadReview: (isAdmin || isDeptHead) && request.status === 'pending_dept_head',
    canManagementDecide: isAdmin && request.status === 'pending_management',
    canOverride: isAdmin && !['cancelled'].includes(request.status),
    canPrint: isAdmin,
  };
}

async function loadApplication(db: D1Database, id: string) {
  return db.prepare(`${LEAVE_APPLICATION_SELECT} WHERE lr.id = ?`).bind(id).first<any>();
}

/** Employees see only their own; managers see their reports; admins see all. */
function scopeClause(user: { role: string; employeeId?: string | null }) {
  if (user.role === 'owner_admin' || user.role === 'finance') return { sql: '', params: [] as any[] };
  if (user.role === 'manager') {
    return {
      sql: 'WHERE (e.manager_id = ? OR e.id = ?)',
      params: [user.employeeId, user.employeeId],
    };
  }
  return { sql: 'WHERE lr.employee_id = ?', params: [user.employeeId] };
}

// Form configuration: letterhead + the real department and leave-type rows.
leaveRoutes.get('/form/config', async (c) => {
  const user = c.get('user');

  const [letterhead, departments, leaveTypes, employee, leaveTpl] = await Promise.all([
    loadLetterhead(c.env),
    c.env.DB.prepare(`SELECT id, name, code FROM departments ORDER BY name ASC`).all<any>(),
    c.env.DB.prepare(`SELECT id, code, name, name_id, name_en, description, default_days, requires_attachment, is_paid FROM leave_types WHERE COALESCE(is_active, 1) = 1 ORDER BY COALESCE(sort_order, 100) ASC, name ASC`).all<any>(),
    user.employeeId
      ? c.env.DB.prepare(`SELECT id, full_name, department_id FROM employees WHERE id = ?`)
          .bind(user.employeeId)
          .first<any>()
      : Promise.resolve(null),
    loadLeaveFormTemplate(c.env),
  ]);

  return c.json({
    letterhead,
    letterheadGaps: letterheadGaps(letterhead),
    departments: departments.results || [],
    leaveTypes: leaveTypes.results || [],
    adminClashFlags: leaveTpl.config.adminClashFlags,
    deptHeadFlags: leaveTpl.config.deptHeadFlags,
    formTitle: leaveTpl.config.formTitle,
    formTemplate: leaveTpl.config,
    viewer: {
      role: user.role,
      employeeId: user.employeeId || null,
      fullName: employee?.full_name || null,
      departmentId: employee?.department_id || null,
      canPrint: user.role === 'owner_admin',
    },
  });
});

// Stage 1 — applicant submits a signed application.
leaveRoutes.post('/applications', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  if (!body) return c.json({ error: 'Body JSON tidak valid.' }, 400);

  const employeeId = String(body.employee_id || user.employeeId || '').trim();
  if (!employeeId) return c.json({ error: 'Karyawan wajib dipilih.' }, 400);

  // Only HR may file on someone else's behalf.
  if (user.role !== 'owner_admin' && employeeId !== user.employeeId) {
    return c.json({ error: 'Anda hanya dapat mengajukan cuti untuk diri sendiri.' }, 403);
  }

  let departmentId = String(body.department_id || '').trim();
  const leaveTypeId = String(body.leave_type_id || '').trim();
  const startDate = String(body.start_date || '').trim();
  const endDate = String(body.end_date || '').trim();
  const signature = String(body.applicant_signature || '').trim();
  const otherNote = String(body.leave_type_other_note || '').trim();
  const reason = String(body.reason || '').trim();

  const missing = Object.entries({ leaveTypeId, startDate, endDate, signature, reason })
    .filter(([, value]) => !value)
    .map(([key]) => key);
  if (missing.length > 0) {
    return c.json({ error: `Lengkapi field berikut: ${missing.join(', ')}.` }, 400);
  }
  if (endDate < startDate) {
    return c.json({ error: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' }, 400);
  }

  const employee = await c.env.DB.prepare(
    `SELECT id, full_name, manager_id, department_id FROM employees WHERE id = ?`
  )
    .bind(employeeId)
    .first<any>();
  if (!employee) return c.json({ error: 'Karyawan tidak ditemukan.' }, 404);

  if (!departmentId) {
    departmentId = String(employee.department_id || '').trim();
  }

  // Resolve department (explicit, employee's own, or first configured department)
  let department = departmentId
    ? await c.env.DB.prepare(`SELECT id, name FROM departments WHERE id = ?`).bind(departmentId).first<any>()
    : null;
  if (!department && !body.department_id) {
    department = await c.env.DB.prepare(`SELECT id, name FROM departments ORDER BY name ASC LIMIT 1`).first<any>();
  }
  if (!department) return c.json({ error: 'Departemen tidak ditemukan.' }, 400);

  const leaveType = await c.env.DB.prepare(`SELECT id, code, name FROM leave_types WHERE id = ?`)
    .bind(leaveTypeId)
    .first<any>();
  if (!leaveType) return c.json({ error: 'Jenis cuti tidak ditemukan.' }, 400);

  if (['other', 'others'].includes(String(leaveType.code).toLowerCase()) && !otherNote) {
    return c.json({ error: 'Jelaskan jenis cuti "Others".' }, 400);
  }

  // Working days, holiday-aware, is the number that actually gets deducted.
  const holidayRows = await c.env.DB.prepare(
    `SELECT date FROM holidays WHERE date BETWEEN ? AND ?`
  )
    .bind(startDate, endDate)
    .all<{ date: string }>();
  const holidays = (holidayRows.results || []).map((row) => row.date);

  const submissionDate = String(body.submission_date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const totalDays = Number(body.total_days) > 0 ? Number(body.total_days) : undefined;

  let referenceNo: string;
  try {
    referenceNo = await nextReferenceNo(c.env, submissionDate);
  } catch (err: any) {
    // A missing column here means migration 0018 has not been applied.
    console.error('[leave] reference number failed:', err?.message || err);
    return c.json(
      { error: 'Gagal membuat nomor referensi. Pastikan migrasi database sudah dijalankan.' },
      500
    );
  }

  const requestId = makeId('lvr');
  const slaDueAt = workingDaySlaDueAt(submissionDate, holidays);
  const computedDays = totalDays ?? Math.max(1, countWorkingDaysFallback(startDate, endDate, holidays));

  if (String(leaveType.code || '').toLowerCase() === 'annual') {
    const bal = await c.env.DB.prepare(
      `SELECT remaining_days FROM leave_balances WHERE employee_id = ? AND leave_type_id = ?`
    )
      .bind(employeeId, leaveTypeId)
      .first<any>();
    if (bal && Number(bal.remaining_days) < computedDays) {
      return c.json(
        {
          error: `Saldo cuti tahunan tidak mencukupi (Tersisa: ${bal.remaining_days} hari, diajukan: ${computedDays} hari)`,
        },
        400
      );
    }
  }

  let savedAttachmentKey: string | null = body.attachment_key ? String(body.attachment_key) : null;
  if (typeof body.attachment_base64 === 'string' && body.attachment_base64.length > 0) {
    savedAttachmentKey = `leave/${employeeId}/${requestId}-${Date.now()}`;
    const raw = body.attachment_base64.includes(',')
      ? body.attachment_base64.split(',').pop() || ''
      : body.attachment_base64;
    const binary = atob(raw);
    const bytes = Uint8Array.from(binary, (char: string) => char.charCodeAt(0));
    await putFile(c.env, {
      key: savedAttachmentKey,
      data: bytes,
      contentType: body.attachment_mime || 'image/jpeg',
    });
  }

  const applicantCtx = await getEmployeeLevelContext(c.env.DB, { ...user, employeeId });
  let initialStatus: LeaveStatus = 'pending_administrator';
  if (hasLevelBypassOnly(applicantCtx, 'bypass_approval_chain')) {
    initialStatus = 'approved';
  } else if (
    hasLevelBypassOnly(applicantCtx, 'bypass_leave_admin_check') &&
    hasLevelBypassOnly(applicantCtx, 'bypass_leave_dept_head')
  ) {
    initialStatus = 'pending_management';
  } else if (hasLevelBypassOnly(applicantCtx, 'bypass_leave_admin_check')) {
    initialStatus = 'pending_dept_head';
  }

  await c.env.DB.prepare(
    `INSERT INTO leave_requests (
       id, tenant_id, employee_id, leave_type_id, start_date, end_date, total_days,
       reason, attachment_key, status, reference_no, submission_date, department_id, department_label,
       leave_type_label, leave_type_other_note, applicant_signature, applicant_signed_at,
       submitted_at, sla_due_at
     ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?)`
  )
    .bind(
      requestId,
      employeeId,
      leaveTypeId,
      startDate,
      endDate,
      computedDays,
      reason,
      savedAttachmentKey,
      initialStatus,
      referenceNo,
      submissionDate,
      department.id,
      department.name,
      leaveType.name,
      otherNote || null,
      signature,
      slaDueAt
    )
    .run();

  if (initialStatus === 'approved') {
    await applyApprovalSideEffects(c.env, {
      id: requestId,
      employee_id: employeeId,
      leave_type_id: leaveTypeId,
      start_date: startDate,
      end_date: endDate,
      total_days: computedDays,
    });
  }

  await auditLeaveAction(c.env.DB, user.userId, 'LEAVE_SUBMITTED', requestId, {
    reference_no: referenceNo,
    status: initialStatus,
    department: department.name,
    leave_type: leaveType.name,
    total_days: computedDays,
    level_code: applicantCtx.level?.code ?? null,
  });

  return c.json(
    { message: 'Pengajuan cuti berhasil dikirim.', requestId, referenceNo, status: initialStatus, slaDueAt },
    201
  );
});

/** Shared working-day count (kept local so the route reads without extra imports). */
function countWorkingDaysFallback(fromISO: string, toISO: string, holidays: string[]): number {
  const holidaySet = new Set(holidays);
  const start = new Date(`${fromISO}T00:00:00Z`);
  const end = new Date(`${toISO}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 1;
  let days = 0;
  for (const cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const day = cursor.getUTCDay();
    if (day === 0 || day === 6) continue;
    if (holidaySet.has(cursor.toISOString().slice(0, 10))) continue;
    days++;
  }
  return days;
}

// List applications, scoped by role.
leaveRoutes.get('/applications', async (c) => {
  const user = c.get('user');
  const status = c.req.query('status');
  const scope = c.req.query('scope');

  let sql = LEAVE_APPLICATION_SELECT;
  const where: string[] = [];
  const params: any[] = [];

  if (scope === 'mine' || user.role === 'employee') {
    where.push('lr.employee_id = ?');
    params.push(user.employeeId);
  } else {
    const scoped = scopeClause(user);
    if (scoped.sql) {
      where.push(scoped.sql.replace(/^WHERE /, ''));
      params.push(...scoped.params);
    }
  }

  if (status && status !== 'all') {
    where.push('lr.status = ?');
    params.push(status);
  }

  if (where.length > 0) sql += ` WHERE ${where.join(' AND ')}`;
  sql += ` ORDER BY COALESCE(lr.submitted_at, lr.created_at) DESC LIMIT 300`;

  const rows = await c.env.DB.prepare(sql).bind(...params).all<any>();
  return c.json({ applications: rows.results || [] });
});

// Conflict detection for the administrative check and department head review.
leaveRoutes.get(
  '/applications/conflicts',
  requireRole(['owner_admin', 'manager']),
  async (c) => {
    const departmentId = c.req.query('departmentId');
    const start = c.req.query('start');
    const end = c.req.query('end');
    const excludeId = c.req.query('excludeId');

    if (!departmentId || !start || !end) {
      return c.json({ error: 'departmentId, start dan end wajib diisi.' }, 400);
    }

    const conflicts = await findLeaveConflicts(c.env.DB, {
      departmentId,
      start,
      end,
      excludeId,
    });
    return c.json({ conflicts });
  }
);

// SLA summary for the dashboard badge.
leaveRoutes.get('/sla-summary', requireRole(['owner_admin']), async (c) => {
  const today = new Date().toISOString().slice(0, 10);
  const row = await c.env.DB.prepare(
    `SELECT
       COUNT(*) AS open_count,
       SUM(CASE WHEN sla_due_at IS NOT NULL AND sla_due_at < ? THEN 1 ELSE 0 END) AS overdue
     FROM leave_requests
     WHERE status IN ('submitted', 'pending_administrator', 'pending_dept_head', 'pending_management')`
  )
    .bind(today)
    .first<any>();

  return c.json({
    open: Number(row?.open_count || 0),
    overdue: Number(row?.overdue || 0),
  });
});

// Single application with its stage history.
leaveRoutes.get('/applications/:id', async (c) => {
  const user = c.get('user');
  const request = await loadApplication(c.env.DB, c.req.param('id'));
  if (!request) return c.json({ error: 'Pengajuan cuti tidak ditemukan.' }, 404);

  const isOwn = user.employeeId && request.employee_id === user.employeeId;
  const isReports = user.role === 'manager';
  if (user.role === 'employee' && !isOwn) return c.json({ error: 'Forbidden' }, 403);
  if (isReports && !isOwn && request.manager_id !== user.employeeId) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const history = await c.env.DB.prepare(
    `SELECT id, action, user_id, new_values, created_at FROM audit_logs
     WHERE entity_type = 'leave_requests' AND entity_id = ?
     ORDER BY created_at ASC`
  )
    .bind(request.id)
    .all<any>();

  const letterhead = await loadLetterhead(c.env);

  return c.json({
    application: {
      ...request,
      submission_date_display: formatDDMMYY(request.submission_date || request.created_at || ''),
      start_date_display: formatDDMMYY(request.start_date || ''),
      end_date_display: formatDDMMYY(request.end_date || ''),
    },
    history: history.results || [],
    letterhead,
    rights: stageRights(user, request),
  });
});

// Stage 2 — administrative check.
leaveRoutes.post('/applications/:id/admin-check', requireRole(['owner_admin']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));

  const request = await loadApplication(c.env.DB, c.req.param('id'));
  if (!request) return c.json({ error: 'Pengajuan cuti tidak ditemukan.' }, 404);

  if (!canTransition(request.status, 'pending_dept_head')) {
    return c.json(
      { error: `Tidak dapat melakukan pemeriksaan administratif pada status "${request.status}".` },
      409
    );
  }

  const leaveTpl = await loadLeaveFormTemplate(c.env);
  const allowedAdminFlags = leaveTpl.config.adminClashFlags.length > 0
    ? leaveTpl.config.adminClashFlags
    : ADMIN_CLASH_FLAGS;
  const flags = parseFlags(body.admin_clash_checks, allowedAdminFlags);
  const otherReason = String(body.admin_other_reason || '').trim().slice(0, 500);

  if (flags.includes('Other reason') && !otherReason) {
    return c.json({ error: 'Isi keterangan untuk "Other reason".' }, 400);
  }

  await c.env.DB.prepare(
    `UPDATE leave_requests
     SET status = 'pending_dept_head',
         admin_clash_checks = ?,
         admin_other_reason = ?,
         admin_checked_by = ?,
         admin_checked_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(JSON.stringify(flags), otherReason || null, user.userId, request.id)
    .run();

  await auditLeaveAction(c.env.DB, user.userId, 'LEAVE_ADMIN_CHECKED', request.id, {
    admin_clash_checks: flags,
    admin_other_reason: otherReason || null,
    from: request.status,
    to: 'pending_dept_head',
  });

  return c.json({ message: 'Pemeriksaan administratif disimpan.', status: 'pending_dept_head' });
});

// Stage 3 — department head review.
leaveRoutes.post(
  '/applications/:id/dept-head-review',
  requireRole(['owner_admin', 'manager']),
  async (c) => {
    const user = c.get('user');
    const body = await c.req.json().catch(() => ({}));

    const request = await loadApplication(c.env.DB, c.req.param('id'));
    if (!request) return c.json({ error: 'Pengajuan cuti tidak ditemukan.' }, 404);

    // Only the applicant's own manager may act, unless it is an HR admin.
    if (user.role === 'manager' && request.manager_id !== user.employeeId) {
      return c.json({ error: 'Anda bukan atasan langsung karyawan ini.' }, 403);
    }

    if (!canTransition(request.status, 'pending_management')) {
      return c.json(
        { error: `Tidak dapat meninjau pada status "${request.status}". Pemeriksaan administratif harus selesai lebih dulu.` },
        409
      );
    }

    const decisionRaw = String(body.dept_head_decision || '').trim().toUpperCase();
    const decision = decisionRaw === 'NOT_APPROVED' ? 'NOT_APPROVED' : decisionRaw === 'APPROVED' ? 'APPROVED' : '';
    if (!decision) {
      return c.json({ error: 'Keputusan department head wajib dipilih.' }, 400);
    }

    const leaveTpl = await loadLeaveFormTemplate(c.env);
    const allowedDeptFlags = leaveTpl.config.deptHeadFlags.length > 0
      ? leaveTpl.config.deptHeadFlags
      : DEPT_HEAD_FLAGS;
    const issues = parseFlags(body.dept_head_issues, allowedDeptFlags);

    await c.env.DB.prepare(
      `UPDATE leave_requests
       SET status = 'pending_management',
           dept_head_issues = ?,
           dept_head_decision = ?,
           dept_head_decided_by = ?,
           dept_head_decided_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
      .bind(JSON.stringify(issues), decision, user.userId, request.id)
      .run();

    await auditLeaveAction(c.env.DB, user.userId, 'LEAVE_DEPT_HEAD_REVIEWED', request.id, {
      dept_head_issues: issues,
      dept_head_decision: decision,
      from: request.status,
      to: 'pending_management',
    });

    return c.json({ message: 'Tinjauan department head disimpan.', status: 'pending_management' });
  }
);

// Stage 4 — final management decision. Requires a signature.
leaveRoutes.post('/applications/:id/management-decision', requireRole(['owner_admin']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));

  const request = await loadApplication(c.env.DB, c.req.param('id'));
  if (!request) return c.json({ error: 'Pengajuan cuti tidak ditemukan.' }, 404);

  const decisionRaw = String(body.management_decision || '').trim().toUpperCase();
  const nextStatus: LeaveStatus | null =
    decisionRaw === 'APPROVED' ? 'approved' : decisionRaw === 'NOT_APPROVED' ? 'rejected' : null;
  if (!nextStatus) {
    return c.json({ error: 'Keputusan management wajib dipilih.' }, 400);
  }

  const signature = String(body.management_signature || '').trim();
  if (!signature) {
    return c.json({ error: 'Tanda tangan management wajib diisi.' }, 400);
  }

  if (!canTransition(request.status, nextStatus)) {
    return c.json(
      { error: `Keputusan akhir tidak dapat diambil pada status "${request.status}".` },
      409
    );
  }

  await c.env.DB.prepare(
    `UPDATE leave_requests
     SET status = ?,
         management_decision = ?,
         management_signature = ?,
         management_signed_at = CURRENT_TIMESTAMP,
         management_by = ?,
         approved_by = ?,
         approved_at = CASE WHEN ? = 'approved' THEN CURRENT_TIMESTAMP ELSE approved_at END,
         rejection_note = CASE WHEN ? = 'rejected' THEN ? ELSE rejection_note END
     WHERE id = ?`
  )
    .bind(
      nextStatus,
      decisionRaw,
      signature,
      user.userId,
      user.userId,
      nextStatus,
      nextStatus,
      String(body.note || '').trim().slice(0, 500) || null,
      request.id
    )
    .run();

  if (nextStatus === 'approved') {
    await applyApprovalSideEffects(c.env, request);
  }

  await auditLeaveAction(c.env.DB, user.userId, 'LEAVE_MANAGEMENT_DECIDED', request.id, {
    management_decision: decisionRaw,
    from: request.status,
    to: nextStatus,
  });

  await notifyLeaveOutcome(c, request, nextStatus, String(body.note || '').trim());

  return c.json({ message: 'Keputusan management tersimpan.', status: nextStatus });
});

// Override — management may force an outcome from any non-terminal status.
leaveRoutes.post('/applications/:id/override', requireRole(['owner_admin']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));

  const request = await loadApplication(c.env.DB, c.req.param('id'));
  if (!request) return c.json({ error: 'Pengajuan cuti tidak ditemukan.' }, 404);

  const raw = String(body.status || '').trim().toLowerCase();
  const nextStatus: LeaveStatus | null =
    raw === 'approved' ? 'approved' : raw === 'rejected' ? 'rejected' : raw === 'cancelled' ? 'cancelled' : null;
  if (!nextStatus) {
    return c.json({ error: 'Status override harus approved, rejected atau cancelled.' }, 400);
  }

  const reason = String(body.reason || '').trim().slice(0, 500);
  if (!reason) return c.json({ error: 'Alasan override wajib diisi.' }, 400);

  if (request.status === 'cancelled' || request.status === 'rejected') {
    return c.json({ error: `Pengajuan yang sudah ${request.status} tidak dapat diubah.` }, 409);
  }
  if (request.status === 'approved' && nextStatus !== 'cancelled') {
    return c.json({ error: `Pengajuan yang sudah disetujui hanya dapat dibatalkan.` }, 409);
  }

  await c.env.DB.prepare(
    `UPDATE leave_requests
     SET status = ?,
         override_reason = ?,
         management_decision = CASE WHEN ? = 'approved' THEN COALESCE(management_decision, 'APPROVED') WHEN ? = 'rejected' THEN COALESCE(management_decision, 'REJECTED') ELSE management_decision END,
         management_signed_at = CASE WHEN ? IN ('approved', 'rejected') THEN COALESCE(management_signed_at, CURRENT_TIMESTAMP) ELSE management_signed_at END,
         management_by = CASE WHEN ? IN ('approved', 'rejected') THEN COALESCE(management_by, ?) ELSE management_by END,
         approved_by = CASE WHEN ? = 'approved' THEN ? ELSE approved_by END,
         approved_at = CASE WHEN ? = 'approved' THEN CURRENT_TIMESTAMP ELSE approved_at END,
         rejection_note = CASE WHEN ? = 'rejected' THEN ? ELSE rejection_note END,
         cancelled_at = CASE WHEN ? = 'cancelled' THEN CURRENT_TIMESTAMP ELSE cancelled_at END,
         cancelled_by = CASE WHEN ? = 'cancelled' THEN ? ELSE cancelled_by END
     WHERE id = ?`
  )
    .bind(
      nextStatus,
      reason,
      nextStatus,
      nextStatus,
      nextStatus,
      nextStatus,
      user.userId,
      nextStatus,
      user.userId,
      nextStatus,
      nextStatus,
      reason,
      nextStatus,
      nextStatus,
      user.userId,
      request.id
    )
    .run();

  if (nextStatus === 'approved') {
    await applyApprovalSideEffects(c.env, request);
  }

  await auditLeaveAction(c.env.DB, user.userId, 'LEAVE_OVERRIDDEN', request.id, {
    from: request.status,
    to: nextStatus,
    reason,
  });

  if (nextStatus !== 'cancelled') {
    await notifyLeaveOutcome(c, request, nextStatus, reason);
  }

  return c.json({ message: 'Override tersimpan.', status: nextStatus });
});

// Delete a leave request (owner_admin only, e.g. cleaning up test entries).
// If the leave was already approved and side effects applied, restores the
// employee's leave balance and removes auto-created leave attendance rows.
leaveRoutes.delete('/requests/:id', requireRole(['owner_admin']), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const req = await c.env.DB.prepare(`SELECT * FROM leave_requests WHERE id = ?`)
    .bind(id)
    .first<any>();
  if (!req) return c.json({ error: 'Pengajuan cuti tidak ditemukan.' }, 404);

  if (req.side_effects_applied_at || req.status === 'approved') {
    const year = parseInt(String(req.start_date).slice(0, 4), 10) || new Date().getUTCFullYear();
    const days = Number(req.total_days || 0);
    if (days > 0) {
      await c.env.DB.prepare(
        `UPDATE leave_balances
         SET used_days = MAX(0, used_days - ?),
             remaining_days = remaining_days + ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE employee_id = ? AND leave_type_id = ? AND year = ?`
      )
        .bind(days, days, req.employee_id, req.leave_type_id, year)
        .run();
    }

    await c.env.DB.prepare(
      `DELETE FROM attendance
       WHERE employee_id = ? AND date BETWEEN ? AND ?
         AND status IN ('on_leave', 'sick') AND clock_in_time IS NULL AND source = 'manual'`
    )
      .bind(req.employee_id, req.start_date, req.end_date)
      .run();
  }

  await c.env.DB.prepare(`DELETE FROM leave_requests WHERE id = ?`).bind(id).run();

  await auditLeaveAction(c.env.DB, user.userId, 'LEAVE_REQUEST_DELETED', id, {
    employee_id: req.employee_id,
    status: req.status,
    start_date: req.start_date,
    end_date: req.end_date,
  });

  return c.json({ message: 'Pengajuan cuti berhasil dihapus.' });
});

// Everything the client needs to render the printable document.
leaveRoutes.get('/applications/:id/print', async (c) => {
  const user = c.get('user');
  const request = await loadApplication(c.env.DB, c.req.param('id'));
  if (!request) return c.json({ error: 'Pengajuan cuti tidak ditemukan.' }, 404);

  const isOwn = user.employeeId && request.employee_id === user.employeeId;
  if (user.role === 'employee' && !isOwn) return c.json({ error: 'Forbidden' }, 403);
  if (user.role !== 'owner_admin' && user.role !== 'manager' && !isOwn) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const rawLang = c.req.query('lang') || c.req.header('X-Language');
  const lang = rawLang === 'en' ? 'en' : 'id';
  const pickLeaveLabel = (row: { name?: string | null; name_id?: string | null; name_en?: string | null }) =>
    lang === 'en'
      ? row.name_en || row.name || row.name_id || ''
      : row.name_id || row.name || row.name_en || '';

  const reqYear =
    parseInt(String(request.start_date || '').slice(0, 4), 10) || new Date().getUTCFullYear();

  // The printed form lists every department and leave type as a checkbox, so the
  // payload carries the full option sets rather than only this application's.
  const [departmentRows, leaveTypeRows, holidayRows, balanceRow, leaveTpl] = await Promise.all([
    c.env.DB.prepare(`SELECT name FROM departments ORDER BY name ASC`).all<any>(),
    c.env.DB.prepare(
      `SELECT id, name, name_id, name_en, default_days FROM leave_types WHERE COALESCE(is_active, 1) = 1 ORDER BY COALESCE(sort_order, 100) ASC, name ASC`
    ).all<any>(),
    request.start_date && request.end_date
      ? c.env.DB.prepare(
          `SELECT date, name, type FROM holidays WHERE date BETWEEN ? AND ? ORDER BY date ASC`
        )
          .bind(String(request.start_date).slice(0, 10), String(request.end_date).slice(0, 10))
          .all<any>()
      : Promise.resolve({ results: [] }),
    request.employee_id && request.leave_type_id
      ? c.env.DB.prepare(
          `SELECT year, total_entitled, used_days, remaining_days, adjusted_days
           FROM leave_balances
           WHERE employee_id = ? AND leave_type_id = ?
           ORDER BY CASE WHEN year = ? THEN 0 ELSE 1 END, year DESC
           LIMIT 1`
        )
          .bind(request.employee_id, request.leave_type_id, reqYear)
          .first<any>()
      : Promise.resolve(null),
    loadLeaveFormTemplate(c.env),
  ]);

  const localizedAppLeaveLabel =
    pickLeaveLabel({
      name: request.leave_type_name || request.leave_type_label,
      name_id: request.leave_type_name_id,
      name_en: request.leave_type_name_en,
    }) || request.leave_type_label;

  const matchedType = (leaveTypeRows.results || []).find((r: any) => r.id === request.leave_type_id);
  const requestedDays = Number(request.total_days || 0);
  const isDeducted = Boolean(request.side_effects_applied_at || request.status === 'approved');
  let leaveBalance: {
    year: number;
    leave_type_label: string;
    total_entitled: number;
    used_days: number;
    remaining_before: number;
    requested_days: number;
    remaining_after: number;
    is_deducted: boolean;
  } | null = null;

  if (balanceRow) {
    const totalEntitled = Number(balanceRow.total_entitled || 0) + Number(balanceRow.adjusted_days || 0);
    const usedDays = Number(balanceRow.used_days || 0);
    const currentRemaining = Number(balanceRow.remaining_days ?? Math.max(0, totalEntitled - usedDays));
    leaveBalance = {
      year: Number(balanceRow.year || reqYear),
      leave_type_label: localizedAppLeaveLabel,
      total_entitled: totalEntitled,
      used_days: usedDays,
      remaining_before: isDeducted ? currentRemaining + requestedDays : currentRemaining,
      requested_days: requestedDays,
      remaining_after: isDeducted ? currentRemaining : currentRemaining - requestedDays,
      is_deducted: isDeducted,
    };
  } else if (matchedType && Number(matchedType.default_days || 0) > 0) {
    const defaultDays = Number(matchedType.default_days);
    leaveBalance = {
      year: reqYear,
      leave_type_label: localizedAppLeaveLabel,
      total_entitled: defaultDays,
      used_days: isDeducted ? requestedDays : 0,
      remaining_before: defaultDays,
      requested_days: requestedDays,
      remaining_after: defaultDays - requestedDays,
      is_deducted: isDeducted,
    };
  }

  return c.json({
    application: {
      ...request,
      leave_type_label: localizedAppLeaveLabel,
    },
    letterhead: await loadLetterhead(c.env),
    adminClashFlags: leaveTpl.config.adminClashFlags,
    deptHeadFlags: leaveTpl.config.deptHeadFlags,
    formTemplate: leaveTpl.config,
    // Full option lists so the printed form shows every checkbox, not just the
    // ones this application happens to use.
    departments: (departmentRows.results || []).map((row: any) => row.name),
    leaveTypes: (leaveTypeRows.results || []).map((row: any) => pickLeaveLabel(row)).filter(Boolean),
    holidays: holidayRows.results || [],
    leaveBalance,
    lang,
    canPrint: user.role === 'owner_admin',
  });
});

/** Emails the applicant the final outcome. Silently skips a missing address. */
async function notifyLeaveOutcome(c: any, request: any, status: string, note: string): Promise<void> {
  if (!['approved', 'rejected'].includes(status)) return;

  if (status === 'approved') {
    triggerWebhookInBackground(c, c.env, 'leave.approved', {
      requestId: request.id,
      employee_id: request.employee_id,
      start_date: request.start_date,
      end_date: request.end_date,
      total_days: request.total_days,
    });
  }

  const employee: any = await c.env.DB.prepare(
    `SELECT full_name, personal_email, company_email FROM employees WHERE id = ?`
  )
    .bind(request.employee_id)
    .first();
  const email = employee?.company_email || employee?.personal_email;
  if (!email) return;

  const company: any = await c.env.DB.prepare(
    `SELECT name, legal_name, custom_domain FROM companies LIMIT 1`
  ).first();
  const appUrl = company?.custom_domain
    ? company.custom_domain.startsWith('http')
      ? company.custom_domain
      : `https://${company.custom_domain}`
    : c.env.APP_URL || undefined;

  const content = getLeaveStatusEmail({
    employeeName: employee.full_name,
    leaveType: request.leave_type_label || request.leave_type_name || 'Leave',
    startDate: request.start_date,
    endDate: request.end_date,
    totalDays: Number(request.total_days),
    status: status as 'approved' | 'rejected',
    reviewerName: 'Management',
    note,
    appUrl,
    companyName: company?.legal_name || company?.name,
  });

  sendEmailInBackground(c, c.env, {
    to: email,
    subject:
      status === 'approved'
        ? 'Pengajuan cuti disetujui (Leave approved)'
        : 'Pengajuan cuti ditolak (Leave rejected)',
    text: content.text,
    html: content.html,
    type: 'leave_status',
  });
}
