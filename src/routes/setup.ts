import { Hono } from 'hono';
import { Bindings } from '../types';
import { hashPassword, signJwt } from '../middleware/auth';
import { decodeBase64Image, putFile } from '../services/storage';
import { isDemoEnv } from '../services/demo-seed';

export const setupRoutes = new Hono<{ Bindings: Bindings }>();

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml']);

export async function checkNeedsSetup(env: Bindings): Promise<boolean> {
  if (isDemoEnv(env)) return false;
  try {
    const comp = await env.DB.prepare(`SELECT setup_completed, name FROM companies LIMIT 1`).first<any>();
    if (!comp) return false;
    if (Number(comp.setup_completed) === 1) return false;
    // Extra safety: if non-seed users already exist, treat as already set up
    const realUser = await env.DB.prepare(
      `SELECT id FROM users WHERE email NOT IN ('admin@openhr.id', 'admin@nusantara.id', 'budi.santoso@nusantara.id') LIMIT 1`
    ).first<any>();
    if (realUser) return false;
    return true;
  } catch {
    // Column not migrated yet on older DB — fail closed (do not expose setup wizard)
    return false;
  }
}

// Public: check whether fresh-install setup wizard is required
setupRoutes.get('/status', async (c) => {
  const needsSetup = await checkNeedsSetup(c.env);
  return c.json({ needsSetup });
});

// Public (one-time only): complete initial fresh-install setup
setupRoutes.post('/complete', async (c) => {
  const needsSetup = await checkNeedsSetup(c.env);
  if (!needsSetup) {
    return c.json({ error: 'Setup awal sudah selesai.' }, 403);
  }

  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Body JSON tidak valid.' }, 400);
  }

  const companyName = String(body.company_name || '').trim();
  const legalName = String(body.legal_name || companyName).trim() || companyName;
  const rawColor = String(body.primary_color || '#0F766E').trim();
  const primaryColor = HEX_COLOR_RE.test(rawColor) ? rawColor.toUpperCase() : '#0F766E';

  const branchName = String(body.branch_name || '').trim();
  const branchAddress = String(body.branch_address || '').trim();
  const timezone = String(body.timezone || 'Asia/Jakarta').trim() || 'Asia/Jakarta';
  const workStart = TIME_RE.test(String(body.work_start || '')) ? String(body.work_start) : '08:30';
  const workEnd = TIME_RE.test(String(body.work_end || '')) ? String(body.work_end) : '17:30';

  const adminName = String(body.admin_name || '').trim();
  const adminEmail = String(body.admin_email || '').trim().toLowerCase();
  const adminPassword = String(body.admin_password || '');

  if (!companyName) return c.json({ error: 'Nama perusahaan wajib diisi.' }, 400);
  if (!branchName) return c.json({ error: 'Nama kantor/cabang utama wajib diisi.' }, 400);
  if (!adminName) return c.json({ error: 'Nama lengkap admin wajib diisi.' }, 400);
  if (!/^\S+@\S+\.\S+$/.test(adminEmail)) return c.json({ error: 'Email admin tidak valid.' }, 400);
  if (adminPassword.length < 8) {
    return c.json({ error: 'Kata sandi minimal 8 karakter.' }, 400);
  }

  // Optional logo upload (base64 data URL)
  let logoUrl: string | null = null;
  if (typeof body.logo_base64 === 'string' && body.logo_base64.trim()) {
    const decoded = decodeBase64Image(body.logo_base64);
    if (!decoded || decoded.bytes.byteLength === 0) {
      return c.json({ error: 'Format logo tidak valid.' }, 400);
    }
    if (!ALLOWED_LOGO_TYPES.has(decoded.contentType)) {
      return c.json({ error: 'Format logo harus PNG, JPG, WEBP, atau SVG.' }, 400);
    }
    if (decoded.bytes.byteLength > MAX_LOGO_BYTES) {
      return c.json({ error: 'Ukuran logo maksimal 2 MB.' }, 400);
    }
    await putFile(c.env, {
      key: 'company/logo',
      data: decoded.bytes,
      contentType: decoded.contentType === 'image/jpg' ? 'image/jpeg' : decoded.contentType,
    });
    logoUrl = `/api/public/company-logo?v=${Date.now()}`;
  }

  const passwordHash = await hashPassword(adminPassword);

  const [compRow, mainBranch, mainAdmin] = await Promise.all([
    c.env.DB.prepare(`SELECT id FROM companies WHERE tenant_id = 'default' LIMIT 1`).first<any>(),
    c.env.DB.prepare(`SELECT id FROM branches WHERE tenant_id = 'default' ORDER BY rowid ASC LIMIT 1`).first<any>(),
    c.env.DB.prepare(`SELECT id, employee_id FROM users WHERE role = 'owner_admin' ORDER BY rowid ASC LIMIT 1`).first<any>(),
  ]);

  const compId = compRow?.id || 'comp-nusantara';
  const branchId = mainBranch?.id || 'branch-jkt';
  const adminUserId = mainAdmin?.id || 'usr-admin-1';
  const adminEmpId = mainAdmin?.employee_id || 'emp-001';

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE companies
       SET name = ?, legal_name = ?, primary_color = ?, address = ?, email = ?,
           npwp = NULL, bpjs_kesehatan_code = NULL, bpjs_tk_code = NULL, phone = NULL,
           logo_url = COALESCE(?, logo_url),
           setup_completed = 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).bind(companyName, legalName, primaryColor, branchAddress || null, adminEmail, logoUrl, compId),

    c.env.DB.prepare(
      `UPDATE branches
       SET name = ?, address = ?, timezone = ?
       WHERE id = ?`
    ).bind(branchName, branchAddress || '-', timezone, branchId),

    // Remove dummy secondary Bandung seed branch if no employees reference it
    c.env.DB.prepare(
      `DELETE FROM branches
       WHERE id = 'branch-bdg'
         AND id != ?
         AND NOT EXISTS (SELECT 1 FROM employees WHERE branch_id = 'branch-bdg')`
    ).bind(branchId),

    c.env.DB.prepare(
      `UPDATE shift_patterns SET start_time = ?, end_time = ? WHERE id = 'shift-reg'`
    ).bind(workStart, workEnd),

    c.env.DB.prepare(
      `UPDATE employees
       SET full_name = ?, personal_email = ?, company_email = ?, address = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).bind(adminName, adminEmail, adminEmail, branchAddress || '-', adminEmpId),

    c.env.DB.prepare(
      `UPDATE users
       SET email = ?, password_hash = ?, is_active = 1
       WHERE id = ?`
    ).bind(adminEmail, passwordHash, adminUserId),

    // Remove dummy seed admin aliases so no default Password123! account remains
    c.env.DB.prepare(
      `DELETE FROM users
       WHERE id != ?
         AND email IN ('admin@openhr.id', 'admin@nusantara.id', 'budi.santoso@nusantara.id')`
    ).bind(adminUserId),
  ];

  await c.env.DB.batch(stmts);

  const jwtSecret = c.env.JWT_SECRET || 'openhr-default-secret-key-change-me';
  const token = await signJwt(
    {
      userId: adminUserId,
      tenantId: 'default',
      email: adminEmail,
      role: 'owner_admin',
      employeeId: adminEmpId,
    },
    jwtSecret
  );

  return c.json({
    message: 'Setup selesai! Selamat datang di openHR.',
    token,
    user: {
      id: adminUserId,
      email: adminEmail,
      role: 'owner_admin',
      employeeId: adminEmpId,
      name: adminName,
      nik: 'ADM001',
      jobTitle: 'System Administrator / HR Admin',
    },
  });
});
