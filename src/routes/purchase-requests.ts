import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import {
  buildClaimSheetWorkbook,
  resolveDirectorName,
  writeClaimWorkbookBuffer,
} from '../services/claim-excel';
import { loadClaimSheetTemplate } from '../services/form-templates';
import { deleteFile, getFile, putFile } from '../services/storage';

export const purchaseRequestRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

purchaseRequestRoutes.use('*', authMiddleware);

const REVIEW_ROLES = ['owner_admin', 'finance', 'manager'] as const;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
]);

function safeFileName(name: string): string {
  return (name || 'quote').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'quote';
}

function normalizePriority(raw: unknown): 'low' | 'normal' | 'high' | 'urgent' {
  const v = String(raw || 'normal').trim().toLowerCase();
  if (v === 'low' || v === 'high' || v === 'urgent') return v;
  return 'normal';
}

function normalizeDate(raw: unknown): string | null {
  const s = String(raw || '').trim().slice(0, 10);
  if (!s) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

interface NormalizedItem {
  description: string;
  category: string;
  quantity: number;
  unit_price: number;
  amount: number;
  vendor_name: string | null;
  cost_centre: string | null;
  project_ref: string | null;
  remarks: string | null;
}

function parseItems(rawItems: unknown): { items: NormalizedItem[]; error?: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { items: [], error: 'Minimal 1 item pembelian wajib diisi.' };
  }
  const items: NormalizedItem[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const it = rawItems[i] as any;
    const description = String(it?.description || '').trim();
    if (!description) {
      return { items: [], error: `Deskripsi item ke-${i + 1} wajib diisi.` };
    }
    const quantity = Number(it?.quantity ?? 1);
    const unitPrice = Number(it?.unit_price ?? 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { items: [], error: `Jumlah (Qty) item "${description}" harus lebih dari 0.` };
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return { items: [], error: `Harga satuan item "${description}" tidak valid.` };
    }
    const rawAmount = it?.amount !== undefined && it?.amount !== null && it?.amount !== ''
      ? Number(it.amount)
      : quantity * unitPrice;
    const amount = Number.isFinite(rawAmount) && rawAmount > 0
      ? Math.round(rawAmount * 100) / 100
      : Math.round(quantity * unitPrice * 100) / 100;
    if (amount <= 0) {
      return { items: [], error: `Total nominal item "${description}" harus lebih dari 0.` };
    }
    items.push({
      description,
      category: String(it?.category || 'Furniture & Equipment').trim() || 'Furniture & Equipment',
      quantity,
      unit_price: unitPrice > 0 ? unitPrice : Math.round((amount / quantity) * 100) / 100,
      amount,
      vendor_name: String(it?.vendor_name || '').trim() || null,
      cost_centre: String(it?.cost_centre || '').trim() || null,
      project_ref: String(it?.project_ref || '').trim() || null,
      remarks: String(it?.remarks || '').trim() || null,
    });
  }
  return { items };
}

async function generateReferenceNo(db: D1Database): Promise<string> {
  const ym = new Date().toISOString().slice(0, 7).replace('-', '');
  const prefix = `PR-${ym}-`;
  const row = await db
    .prepare(
      `SELECT reference_no FROM purchase_requests
       WHERE reference_no LIKE ?
       ORDER BY reference_no DESC LIMIT 1`
    )
    .bind(`${prefix}%`)
    .first<{ reference_no: string }>();
  let nextNum = 1;
  if (row?.reference_no) {
    const tail = parseInt(row.reference_no.slice(prefix.length), 10);
    if (!Number.isNaN(tail)) nextNum = tail + 1;
  }
  return `${prefix}${String(nextNum).padStart(3, '0')}`;
}

async function canAccessRequest(db: D1Database, user: AuthContext['user'], prEmployeeId: string): Promise<boolean> {
  if (['owner_admin', 'finance'].includes(user.role)) return true;
  if (user.employeeId && user.employeeId === prEmployeeId) return true;
  if (user.role === 'manager' && user.employeeId) {
    const emp = await db
      .prepare(`SELECT manager_id FROM employees WHERE id = ?`)
      .bind(prEmployeeId)
      .first<{ manager_id: string | null }>();
    return emp?.manager_id === user.employeeId;
  }
  return false;
}

async function fetchRequestHeader(db: D1Database, id: string) {
  return db
    .prepare(
      `SELECT pr.*,
              e.full_name AS employee_name,
              e.nik AS employee_nik,
              e.job_title AS employee_job_title,
              e.manager_id AS employee_manager_id,
              d.name AS department_name,
              mgr.full_name AS manager_name,
              c.name AS company_name,
              COALESCE(ea.full_name, ua.email) AS approver_name,
              COALESCE(ep.full_name, up.email) AS purchaser_name
       FROM purchase_requests pr
       LEFT JOIN employees e ON pr.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       LEFT JOIN employees mgr ON e.manager_id = mgr.id
       LEFT JOIN companies c ON e.company_id = c.id
       LEFT JOIN users ua ON pr.approved_by = ua.id
       LEFT JOIN employees ea ON ua.employee_id = ea.id
       LEFT JOIN users up ON pr.purchased_by = up.id
       LEFT JOIN employees ep ON up.employee_id = ep.id
       WHERE pr.id = ?`
    )
    .bind(id)
    .first<any>();
}

function mapPrItemsToClaimRows(
  items: any[],
  pr: {
    reference_no?: string;
    needed_by_date?: string | null;
    created_at?: string | null;
    vendor_name?: string | null;
    title?: string | null;
  }
) {
  const defaultDate =
    normalizeDate(pr.needed_by_date) ||
    normalizeDate(pr.created_at) ||
    new Date().toISOString().slice(0, 10);

  return items.map((item) => {
    const qty = Number(item.quantity || 1);
    const unitPrice = Number(item.unit_price || 0);
    const qtySuffix = qty !== 1 ? ` (${qty} × ${unitPrice.toLocaleString('en-US')})` : '';
    const vendor = item.vendor_name || pr.vendor_name || '';
    const remarkParts = [
      vendor ? `Vendor: ${vendor}` : '',
      item.remarks || '',
    ].filter(Boolean);

    return {
      expense_date: defaultDate,
      created_at: item.created_at || pr.created_at || defaultDate,
      description: `${item.description || ''}${qtySuffix}`,
      category: item.category || 'Others',
      amount: Number(item.amount || 0),
      cost_centre: item.cost_centre || '',
      project_ref: item.project_ref || pr.reference_no || '',
      remarks: remarkParts.join(' · '),
    };
  });
}

// 1. List purchase requests
purchaseRequestRoutes.get('/', async (c) => {
  const user = c.get('user');
  const status = c.req.query('status');
  const month = c.req.query('month');
  const search = (c.req.query('search') || '').trim().toLowerCase();

  let query = `
    SELECT pr.*,
           e.full_name AS employee_name,
           e.nik AS employee_nik,
           d.name AS department_name,
           COALESCE(ea.full_name, ua.email) AS approver_name,
           COALESCE(ep.full_name, up.email) AS purchaser_name,
           (SELECT COUNT(*) FROM purchase_request_items i WHERE i.purchase_request_id = pr.id) AS item_count,
           (SELECT COUNT(*) FROM purchase_request_attachments a WHERE a.purchase_request_id = pr.id) AS attachment_count
    FROM purchase_requests pr
    LEFT JOIN employees e ON pr.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    LEFT JOIN users ua ON pr.approved_by = ua.id
    LEFT JOIN employees ea ON ua.employee_id = ea.id
    LEFT JOIN users up ON pr.purchased_by = up.id
    LEFT JOIN employees ep ON up.employee_id = ep.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (user.role === 'employee') {
    query += ` AND pr.employee_id = ?`;
    params.push(user.employeeId || '__none__');
  } else if (user.role === 'manager') {
    query += ` AND (pr.employee_id = ? OR e.manager_id = ?)`;
    params.push(user.employeeId || '__none__', user.employeeId || '__none__');
  }

  if (status && status !== 'all') {
    query += ` AND pr.status = ?`;
    params.push(status);
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    query += ` AND substr(COALESCE(pr.needed_by_date, pr.created_at), 1, 7) = ?`;
    params.push(month);
  }
  if (search) {
    query += ` AND (LOWER(pr.title) LIKE ? OR LOWER(pr.reference_no) LIKE ? OR LOWER(COALESCE(pr.vendor_name, '')) LIKE ? OR LOWER(COALESCE(e.full_name, '')) LIKE ?)`;
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }

  query += ` ORDER BY pr.created_at DESC`;

  const res = await c.env.DB.prepare(query).bind(...params).all<any>();
  return c.json({ requests: res.results || [] });
});

// 2. Export monthly Purchase Requests using the exact same Claim Sheet Excel template
purchaseRequestRoutes.get('/export-excel', async (c) => {
  const user = c.get('user');
  const month = c.req.query('month') || new Date().toISOString().slice(0, 7);
  const status = c.req.query('status') || '';

  let query = `
    SELECT pr.id, pr.reference_no, pr.title, pr.vendor_name AS pr_vendor, pr.needed_by_date, pr.created_at AS pr_created_at,
           pr.employee_id, e.full_name AS employee_name, e.nik, e.job_title, d.name AS department_name,
           mgr.full_name AS manager_name, comp.name AS company_name,
           i.description, i.category, i.quantity, i.unit_price, i.amount, i.vendor_name, i.cost_centre, i.project_ref, i.remarks, i.created_at
    FROM purchase_request_items i
    JOIN purchase_requests pr ON pr.id = i.purchase_request_id
    LEFT JOIN employees e ON pr.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    LEFT JOIN employees mgr ON e.manager_id = mgr.id
    LEFT JOIN companies comp ON e.company_id = comp.id
    WHERE pr.status != 'cancelled' AND pr.status != 'rejected'
  `;
  const params: any[] = [];

  if (user.role === 'employee') {
    query += ` AND pr.employee_id = ?`;
    params.push(user.employeeId || '__none__');
  } else if (user.role === 'manager') {
    query += ` AND (pr.employee_id = ? OR e.manager_id = ?)`;
    params.push(user.employeeId || '__none__', user.employeeId || '__none__');
  }

  if (month && /^\d{4}-\d{2}$/.test(month)) {
    query += ` AND substr(COALESCE(pr.needed_by_date, pr.created_at), 1, 7) = ?`;
    params.push(month);
  }
  if (status && status !== 'all') {
    query += ` AND pr.status = ?`;
    params.push(status);
  }

  query += ` ORDER BY COALESCE(pr.needed_by_date, pr.created_at) ASC, pr.reference_no ASC`;

  const [itemsRes, compRow, orgEmpRes, claimTpl] = await Promise.all([
    c.env.DB.prepare(query).bind(...params).all<any>(),
    c.env.DB.prepare(`SELECT name FROM companies LIMIT 1`).first<{ name: string }>(),
    c.env.DB.prepare(
      `SELECT e.id, e.full_name, e.job_title, e.manager_id, e.lifecycle_status, u.role
       FROM employees e
       LEFT JOIN users u ON u.employee_id = e.id`
    ).all<any>(),
    loadClaimSheetTemplate(c.env, { withBytes: true }),
  ]);

  const rows = itemsRes.results || [];
  const mappedClaims = rows.map((r) =>
    mapPrItemsToClaimRows([r], {
      reference_no: r.reference_no,
      needed_by_date: r.needed_by_date,
      created_at: r.pr_created_at,
      vendor_name: r.pr_vendor,
      title: r.title,
    })[0]
  );

  const companyName = rows[0]?.company_name || compRow?.name || 'Company';
  const employeeName = rows.length > 0 && new Set(rows.map((r) => r.employee_id)).size === 1
    ? rows[0].employee_name
    : user.name || 'All Requesters';
  const directorName = resolveDirectorName(orgEmpRes.results || [], rows[0]?.employee_id || user.employeeId);

  const wb = buildClaimSheetWorkbook({
    companyName,
    month,
    employeeName,
    employeeNik: rows[0]?.nik,
    employeeJobTitle: rows[0]?.job_title,
    employeeDepartment: rows[0]?.department_name,
    checkedByName: rows[0]?.manager_name || '',
    approverName: directorName || '',
    claims: mappedClaims,
    includeSalary: false,
    templateConfig: {
      ...claimTpl.config,
      sheetName: 'Purchase Requests',
      titlePattern: claimTpl.config.titlePattern
        .replace(/EXPENSES/gi, 'PURCHASE REQUESTS')
        .replace(/CLAIMS/gi, 'PURCHASE REQUESTS'),
      includeSalaryRow: false,
      includeAttendanceSheet: false,
    },
    customTemplateBytes: claimTpl.customTemplateBytes,
  });

  const buf = writeClaimWorkbookBuffer(wb);
  const safeFilename = `Purchase_Requests_${month || 'All'}.xlsx`;
  c.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  c.header('Content-Disposition', `attachment; filename="${safeFilename}"`);
  return c.body(buf as any);
});

// 3. Get single Purchase Request detail (with items & attachments)
purchaseRequestRoutes.get('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const request = await fetchRequestHeader(c.env.DB, id);
  if (!request) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);
  if (!(await canAccessRequest(c.env.DB, user, request.employee_id))) {
    return c.json({ error: 'Anda tidak memiliki akses ke permintaan pembelian ini.' }, 403);
  }

  const [itemsRes, attRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT * FROM purchase_request_items WHERE purchase_request_id = ? ORDER BY rowid ASC`
    )
      .bind(id)
      .all<any>(),
    c.env.DB.prepare(
      `SELECT id, file_name, mime_type, file_size, created_at
       FROM purchase_request_attachments
       WHERE purchase_request_id = ?
       ORDER BY created_at ASC`
    )
      .bind(id)
      .all<any>(),
  ]);

  const attachments = (attRes.results || []).map((a) => ({
    ...a,
    url: `/api/purchase-requests/${id}/attachments/${a.id}`,
  }));

  return c.json({
    request,
    items: itemsRes.results || [],
    attachments,
  });
});

// 4. Export a single Purchase Request using the exact same Claim Sheet Excel template
purchaseRequestRoutes.get('/:id/export-excel', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const request = await fetchRequestHeader(c.env.DB, id);
  if (!request) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);
  if (!(await canAccessRequest(c.env.DB, user, request.employee_id))) {
    return c.json({ error: 'Anda tidak memiliki akses ke permintaan pembelian ini.' }, 403);
  }

  const [itemsRes, compRow, orgEmpRes, claimTpl] = await Promise.all([
    c.env.DB.prepare(
      `SELECT * FROM purchase_request_items WHERE purchase_request_id = ? ORDER BY rowid ASC`
    )
      .bind(id)
      .all<any>(),
    c.env.DB.prepare(`SELECT name FROM companies LIMIT 1`).first<{ name: string }>(),
    c.env.DB.prepare(
      `SELECT e.id, e.full_name, e.job_title, e.manager_id, e.lifecycle_status, u.role
       FROM employees e
       LEFT JOIN users u ON u.employee_id = e.id`
    ).all<any>(),
    loadClaimSheetTemplate(c.env, { withBytes: true }),
  ]);

  const items = itemsRes.results || [];
  const month = (request.needed_by_date || request.created_at || new Date().toISOString()).slice(0, 7);
  const companyName = request.company_name || compRow?.name || 'Company';
  const employeeName = request.employee_name || user.name || 'Requester';
  const directorName = resolveDirectorName(orgEmpRes.results || [], request.employee_id);
  const approverName = request.approver_name || directorName || '';
  const checkedByName =
    request.manager_name && request.manager_name.toLowerCase() !== approverName.toLowerCase()
      ? request.manager_name
      : '';

  const mappedClaims = mapPrItemsToClaimRows(items, request);

  const wb = buildClaimSheetWorkbook({
    companyName,
    month,
    employeeName,
    employeeNik: request.employee_nik,
    employeeJobTitle: request.employee_job_title,
    employeeDepartment: request.department_name,
    checkedByName,
    approverName,
    claims: mappedClaims,
    includeSalary: false,
    templateConfig: {
      ...claimTpl.config,
      sheetName: 'Purchase Request',
      titlePattern: `${request.reference_no} — PURCHASE REQUEST (${(request.title || '').toUpperCase()})`,
      includeSalaryRow: false,
      includeAttendanceSheet: false,
    },
    customTemplateBytes: claimTpl.customTemplateBytes,
  });

  const buf = writeClaimWorkbookBuffer(wb);
  const cleanRef = String(request.reference_no || id).replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeFilename = `Purchase_Request_${cleanRef}.xlsx`;

  c.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  c.header('Content-Disposition', `attachment; filename="${safeFilename}"`);
  return c.body(buf as any);
});

// 5. Create Purchase Request
purchaseRequestRoutes.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Body JSON tidak valid.' }, 400);
  }

  const title = String(body.title || '').trim();
  if (!title) return c.json({ error: 'Judul permintaan pembelian wajib diisi.' }, 400);

  const parsed = parseItems(body.items);
  if (parsed.error) return c.json({ error: parsed.error }, 400);

  let employeeId = user.employeeId || '';
  if (['owner_admin', 'finance'].includes(user.role) && body.employee_id) {
    employeeId = String(body.employee_id).trim();
  }
  if (!employeeId) {
    const fallbackEmp = await c.env.DB.prepare(`SELECT id FROM employees ORDER BY rowid ASC LIMIT 1`).first<{ id: string }>();
    employeeId = fallbackEmp?.id || '';
  }
  if (!employeeId) {
    return c.json({ error: 'Pemohon (karyawan) wajib ditentukan.' }, 400);
  }

  const id = `pr-${crypto.randomUUID().slice(0, 12)}`;
  const referenceNo = await generateReferenceNo(c.env.DB);
  const purpose = String(body.purpose || '').trim() || null;
  const vendorName = String(body.vendor_name || '').trim() || null;
  const neededByDate = normalizeDate(body.needed_by_date);
  const priority = normalizePriority(body.priority);
  const totalAmount = Math.round(parsed.items.reduce((sum, it) => sum + it.amount, 0) * 100) / 100;

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO purchase_requests (
         id, tenant_id, reference_no, employee_id, title, purpose,
         vendor_name, needed_by_date, priority, total_amount, status
       ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    ).bind(id, referenceNo, employeeId, title, purpose, vendorName, neededByDate, priority, totalAmount),
  ];

  for (const it of parsed.items) {
    const itemId = `pri-${crypto.randomUUID().slice(0, 12)}`;
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO purchase_request_items (
           id, purchase_request_id, description, category, quantity,
           unit_price, amount, vendor_name, cost_centre, project_ref, remarks
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        itemId,
        id,
        it.description,
        it.category,
        it.quantity,
        it.unit_price,
        it.amount,
        it.vendor_name,
        it.cost_centre,
        it.project_ref,
        it.remarks
      )
    );
  }

  await c.env.DB.batch(stmts);

  return c.json(
    {
      id,
      reference_no: referenceNo,
      total_amount: totalAmount,
      status: 'pending',
      message: 'Permintaan pembelian berhasil diajukan.',
    },
    201
  );
});

// 6. Update Purchase Request (requester while pending/rejected; admin/finance anytime)
purchaseRequestRoutes.put('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);

  const isAdmin = ['owner_admin', 'finance'].includes(user.role);
  const isOwner = user.employeeId && user.employeeId === existing.employee_id;
  if (!isAdmin && !isOwner) {
    return c.json({ error: 'Anda tidak memiliki izin mengubah permintaan ini.' }, 403);
  }
  if (!isAdmin && !['pending', 'rejected'].includes(existing.status)) {
    return c.json({ error: 'Hanya permintaan berstatus menunggu atau ditolak yang dapat diubah.' }, 400);
  }

  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') return c.json({ error: 'Body JSON tidak valid.' }, 400);

  const title = String(body.title || '').trim();
  if (!title) return c.json({ error: 'Judul permintaan pembelian wajib diisi.' }, 400);

  const parsed = parseItems(body.items);
  if (parsed.error) return c.json({ error: parsed.error }, 400);

  const purpose = String(body.purpose || '').trim() || null;
  const vendorName = String(body.vendor_name || '').trim() || null;
  const neededByDate = normalizeDate(body.needed_by_date);
  const priority = normalizePriority(body.priority);
  const totalAmount = Math.round(parsed.items.reduce((sum, it) => sum + it.amount, 0) * 100) / 100;

  // If a rejected request is edited by the requester (or explicitly resubmitted), reset to pending
  let nextStatus = existing.status;
  let nextRejectionReason = existing.rejection_reason;
  if (existing.status === 'rejected' && (!isAdmin || body.resubmit !== false)) {
    nextStatus = 'pending';
    nextRejectionReason = null;
  } else if (isAdmin && typeof body.status === 'string' && ['pending', 'approved', 'rejected', 'purchased', 'cancelled'].includes(body.status)) {
    nextStatus = body.status;
    if (nextStatus !== 'rejected') nextRejectionReason = null;
  }

  const purchaseNotes =
    body.purchase_notes !== undefined
      ? String(body.purchase_notes || '').trim() || null
      : existing.purchase_notes;

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE purchase_requests
       SET title = ?, purpose = ?, vendor_name = ?, needed_by_date = ?,
           priority = ?, total_amount = ?, status = ?, rejection_reason = ?,
           purchase_notes = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).bind(
      title,
      purpose,
      vendorName,
      neededByDate,
      priority,
      totalAmount,
      nextStatus,
      nextRejectionReason,
      purchaseNotes,
      id
    ),
    c.env.DB.prepare(`DELETE FROM purchase_request_items WHERE purchase_request_id = ?`).bind(id),
  ];

  for (const it of parsed.items) {
    const itemId = `pri-${crypto.randomUUID().slice(0, 12)}`;
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO purchase_request_items (
           id, purchase_request_id, description, category, quantity,
           unit_price, amount, vendor_name, cost_centre, project_ref, remarks
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        itemId,
        id,
        it.description,
        it.category,
        it.quantity,
        it.unit_price,
        it.amount,
        it.vendor_name,
        it.cost_centre,
        it.project_ref,
        it.remarks
      )
    );
  }

  await c.env.DB.batch(stmts);
  return c.json({ id, status: nextStatus, total_amount: totalAmount, message: 'Permintaan pembelian diperbarui.' });
});

// 7. Approve Purchase Request
purchaseRequestRoutes.post('/:id/approve', requireRole([...REVIEW_ROLES]), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);
  if (existing.status !== 'pending') {
    return c.json({ error: 'Hanya permintaan berstatus menunggu yang dapat disetujui.' }, 400);
  }

  await c.env.DB.prepare(
    `UPDATE purchase_requests
     SET status = 'approved', approved_by = ?, approved_at = CURRENT_TIMESTAMP,
         rejection_reason = NULL, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(user.userId, id)
    .run();

  return c.json({ id, status: 'approved', message: 'Permintaan pembelian disetujui.' });
});

// 8. Reject Purchase Request
purchaseRequestRoutes.post('/:id/reject', requireRole([...REVIEW_ROLES]), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);
  if (existing.status !== 'pending') {
    return c.json({ error: 'Hanya permintaan berstatus menunggu yang dapat ditolak.' }, 400);
  }

  const body = await c.req.json().catch(() => ({} as any));
  const reason = String(body?.reason || '').trim() || null;

  await c.env.DB.prepare(
    `UPDATE purchase_requests
     SET status = 'rejected', approved_by = ?, approved_at = CURRENT_TIMESTAMP,
         rejection_reason = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(user.userId, reason, id)
    .run();

  return c.json({ id, status: 'rejected', message: 'Permintaan pembelian ditolak.' });
});

// 9. Mark Approved PR as Purchased
purchaseRequestRoutes.post('/:id/mark-purchased', requireRole(['owner_admin', 'finance']), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);
  if (existing.status !== 'approved') {
    return c.json({ error: 'Hanya permintaan yang sudah disetujui yang dapat ditandai sudah dibeli.' }, 400);
  }

  const body = await c.req.json().catch(() => ({} as any));
  const notes = String(body?.notes || '').trim() || null;

  await c.env.DB.prepare(
    `UPDATE purchase_requests
     SET status = 'purchased', purchased_by = ?, purchased_at = CURRENT_TIMESTAMP,
         purchase_notes = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(user.userId, notes, id)
    .run();

  return c.json({ id, status: 'purchased', message: 'Permintaan pembelian ditandai sudah dibeli.' });
});

// 10. Cancel Purchase Request
purchaseRequestRoutes.post('/:id/cancel', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);
  const isAdmin = ['owner_admin', 'finance'].includes(user.role);
  const isOwner = user.employeeId && user.employeeId === existing.employee_id;
  if (!isAdmin && !isOwner) return c.json({ error: 'Tidak memiliki izin.' }, 403);
  if (existing.status !== 'pending') {
    return c.json({ error: 'Hanya permintaan berstatus menunggu yang dapat dibatalkan.' }, 400);
  }

  await c.env.DB.prepare(
    `UPDATE purchase_requests SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
  )
    .bind(id)
    .run();

  return c.json({ id, status: 'cancelled', message: 'Permintaan pembelian dibatalkan.' });
});

// 11. Delete Purchase Request
purchaseRequestRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);

  const isAdmin = ['owner_admin', 'finance'].includes(user.role);
  const isOwner = user.employeeId && user.employeeId === existing.employee_id;
  if (!isAdmin && !(isOwner && ['pending', 'cancelled', 'rejected'].includes(existing.status))) {
    return c.json({ error: 'Tidak dapat menghapus permintaan pembelian ini.' }, 403);
  }

  const atts = await c.env.DB.prepare(
    `SELECT file_key FROM purchase_request_attachments WHERE purchase_request_id = ?`
  )
    .bind(id)
    .all<{ file_key: string }>();

  for (const a of atts.results || []) {
    await deleteFile(c.env, a.file_key).catch(() => {});
  }

  await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM purchase_request_attachments WHERE purchase_request_id = ?`).bind(id),
    c.env.DB.prepare(`DELETE FROM purchase_request_items WHERE purchase_request_id = ?`).bind(id),
    c.env.DB.prepare(`DELETE FROM purchase_requests WHERE id = ?`).bind(id),
  ]);

  return c.json({ message: 'Permintaan pembelian dihapus.' });
});

// 12. Upload quote/spec attachment
purchaseRequestRoutes.post('/:id/attachments', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Permintaan pembelian tidak ditemukan.' }, 404);
  if (!(await canAccessRequest(c.env.DB, user, existing.employee_id))) {
    return c.json({ error: 'Tidak memiliki izin.' }, 403);
  }

  const form = await c.req.formData().catch(() => null);
  const file = form?.get('file') as File | null;
  if (!file || typeof file.arrayBuffer !== 'function') {
    return c.json({ error: 'File lampiran wajib dipilih.' }, 400);
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return c.json({ error: 'Ukuran file maksimal 10 MB.' }, 400);
  }
  const mime = (file.type || 'application/octet-stream').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mime) && !/\.(pdf|png|jpe?g|webp|xlsx|xls|csv)$/i.test(file.name)) {
    return c.json({ error: 'Format file harus PDF, gambar, atau Excel/CSV.' }, 400);
  }

  const attId = `pra-${crypto.randomUUID().slice(0, 12)}`;
  const key = `purchase-requests/${id}/${attId}-${safeFileName(file.name)}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  await putFile(c.env, { key, data: bytes, contentType: mime });

  await c.env.DB.prepare(
    `INSERT INTO purchase_request_attachments (
       id, purchase_request_id, file_key, file_name, mime_type, file_size, uploaded_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(attId, id, key, file.name, mime, bytes.byteLength, user.userId)
    .run();

  return c.json(
    {
      id: attId,
      file_name: file.name,
      mime_type: mime,
      file_size: bytes.byteLength,
      url: `/api/purchase-requests/${id}/attachments/${attId}`,
    },
    201
  );
});

// 13. Download attachment
purchaseRequestRoutes.get('/:id/attachments/:attId', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const attId = c.req.param('attId');
  const existing = await c.env.DB.prepare(`SELECT employee_id FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Tidak ditemukan.' }, 404);
  if (!(await canAccessRequest(c.env.DB, user, existing.employee_id))) {
    return c.json({ error: 'Tidak memiliki izin.' }, 403);
  }

  const att = await c.env.DB.prepare(
    `SELECT * FROM purchase_request_attachments WHERE id = ? AND purchase_request_id = ?`
  )
    .bind(attId, id)
    .first<any>();
  if (!att) return c.json({ error: 'Lampiran tidak ditemukan.' }, 404);

  const file = await getFile(c.env, att.file_key);
  if (!file) return c.json({ error: 'File tidak ditemukan di penyimpanan.' }, 404);

  c.header('Content-Type', att.mime_type || 'application/octet-stream');
  c.header('Content-Disposition', `inline; filename="${safeFileName(att.file_name)}"`);
  return c.body(file.data as any);
});

// 14. Delete attachment
purchaseRequestRoutes.delete('/:id/attachments/:attId', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const attId = c.req.param('attId');
  const existing = await c.env.DB.prepare(`SELECT * FROM purchase_requests WHERE id = ?`).bind(id).first<any>();
  if (!existing) return c.json({ error: 'Tidak ditemukan.' }, 404);
  const isAdmin = ['owner_admin', 'finance'].includes(user.role);
  const isOwner = user.employeeId && user.employeeId === existing.employee_id;
  if (!isAdmin && !isOwner) return c.json({ error: 'Tidak memiliki izin.' }, 403);

  const att = await c.env.DB.prepare(
    `SELECT file_key FROM purchase_request_attachments WHERE id = ? AND purchase_request_id = ?`
  )
    .bind(attId, id)
    .first<{ file_key: string }>();
  if (!att) return c.json({ error: 'Lampiran tidak ditemukan.' }, 404);

  await deleteFile(c.env, att.file_key).catch(() => {});
  await c.env.DB.prepare(`DELETE FROM purchase_request_attachments WHERE id = ?`).bind(attId).run();
  return c.json({ message: 'Lampiran dihapus.' });
});
