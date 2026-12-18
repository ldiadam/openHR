import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { Bindings } from './types';
import { authRoutes } from './routes/auth';
import { employeeRoutes } from './routes/employees';
import { attendanceRoutes } from './routes/attendance';
import { leaveRoutes } from './routes/leave';
import { shiftRoutes } from './routes/shifts';
import { payrollRoutes } from './routes/payroll';
import { kasbonRoutes } from './routes/kasbon';
import { pettyCashRoutes } from './routes/petty-cash';
import { purchaseRequestRoutes } from './routes/purchase-requests';
import { officeExpensesRoutes } from './routes/office-expenses';
import { reportRoutes } from './routes/reports';
import { settingsRoutes } from './routes/settings';
import { signingRoutes } from './routes/signing';
import { templateRoutes } from './routes/templates';
import { taskRoutes } from './routes/tasks';
import { announcementRoutes } from './routes/announcements';
import { assetRoutes } from './routes/assets';
import { offboardingRoutes } from './routes/offboarding';
import { performanceRoutes } from './routes/performance';
import { recruitmentRoutes } from './routes/recruitment';
import { careersRoutes } from './routes/careers';
import { onboardingPublicRoutes } from './routes/onboarding-public';
import { simpleSignPublicRoutes, simpleSignAdminRoutes } from './routes/simple-sign';
import { setupRoutes, checkNeedsSetup } from './routes/setup';
import { webhookRoutes } from './routes/webhooks';
import { employeeLevelRoutes } from './routes/employee-levels';
import { clientVisitRoutes } from './routes/client-visits';
import { disciplinaryRoutes } from './routes/disciplinary';
import { trainingRoutes } from './routes/training';
import { benefitRoutes } from './routes/benefits';
import { feedRoutes } from './routes/feed';
import { surveyRoutes } from './routes/surveys';
import { ticketRoutes } from './routes/tickets';
import { timesheetRoutes } from './routes/timesheets';
import { travelRoutes } from './routes/travel';
import { legalRoutes } from './routes/legal';
import { getFile, normalizeStoredImage } from './services/storage';
import { verifyPettyCashToken } from './services/petty-cash-workflow';
import { verifyCalendarIcsToken } from './utils/calendarIcsToken';
import { verifyBadgeToken } from './utils/id-card-token';
import { requireModule } from './middleware/modules';
import { hasPurelymailConfig, parseModulesConfig } from '../shared/modules';
import { authMiddleware, requireRole, verifyJwt } from './middleware/auth';
import { isDemoEnv, resetDemoDatabase, runDemoDailyResetIfDue } from './services/demo-seed';
import {
  formatErrorObject,
  makeRequestId,
  recordErrorLog,
  safeClientErrorMessage,
} from './services/error-logger';
import { runTmsReminders } from './services/tms-reminders';

const app = new Hono<{ Bindings: Bindings; Variables: { requestId?: string; user?: any } }>();

// Request ID + slow-request observability middleware (free-tier friendly: only logs slow/error requests)
app.use('/api/*', async (c, next) => {
  const requestId = c.req.header('x-request-id') || makeRequestId();
  c.set('requestId', requestId);
  c.header('X-Request-Id', requestId);
  const start = Date.now();
  await next();
  const durationMs = Date.now() - start;
  if (durationMs >= 3000) {
    const task = recordErrorLog(c.env, {
      requestId,
      level: 'warn',
      source: 'server',
      method: c.req.method,
      path: new URL(c.req.url).pathname,
      statusCode: c.res.status,
      message: `Slow API request (${durationMs}ms)`,
      userAgent: c.req.header('user-agent') || null,
      metadata: { duration_ms: durationMs },
    });
    try {
      c.executionCtx.waitUntil(task);
    } catch {
      // non-worker runtime
    }
  }
});

// Enable CORS for API
app.use(
  '/api/*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposeHeaders: ['X-Request-Id'],
  })
);

// Public Client Crash / Error Reporter (rate-limited & deduped inside recordErrorLog)
app.post('/api/public/client-errors', async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body.message !== 'string' || !body.message.trim()) {
    return c.json({ ok: false }, 400);
  }

  let userId: string | null = null;
  let userEmail: string | null = null;
  const authHeader = c.req.header('authorization') || '';
  if (authHeader.startsWith('Bearer ') && c.env.JWT_SECRET) {
    try {
      const payload = await verifyJwt(authHeader.slice(7).trim(), c.env.JWT_SECRET);
      if (payload) {
        userId = payload.userId || null;
        userEmail = payload.email || null;
      }
    } catch {
      // ignore invalid token on error report
    }
  }

  const requestId = c.get('requestId') || makeRequestId();
  const id = await recordErrorLog(c.env, {
    requestId,
    level: body.level === 'warn' ? 'warn' : 'error',
    source: 'client',
    method: 'CLIENT',
    path: typeof body.url === 'string' ? body.url.slice(0, 240) : null,
    message: body.message,
    stack: typeof body.stack === 'string' ? body.stack : null,
    userId,
    userEmail,
    userAgent: c.req.header('user-agent') || null,
    metadata: {
      componentStack: typeof body.componentStack === 'string' ? body.componentStack.slice(0, 1200) : undefined,
      kind: typeof body.kind === 'string' ? body.kind : undefined,
    },
  });

  return c.json({ ok: true, id, request_id: requestId });
});

// Health check
app.get('/api/health', (c) => {
  return c.json({
    status: 'ok',
    app: 'openHR Indonesian SME HR & Payroll',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Demo-only lazy once-per-day reset (uses 0 Cloudflare cron triggers)
app.use('/api/*', async (c, next) => {
  if (isDemoEnv(c.env) && c.req.path !== '/api/demo/reset') {
    await runDemoDailyResetIfDue(c.env).catch(() => {});
  }
  await next();
});

// Public Company Profile endpoint (for branding on login & unauthenticated views)
app.get('/api/public/company', async (c) => {
  try {
    let comp: any = null;
    try {
      comp = await c.env.DB.prepare(
        `SELECT name, legal_name, logo_url, document_logo_url, login_banner_url, primary_color, address, phone, email, custom_domain, purelymail_domain, purelymail_api_token, purelymail_smtp_pass, modules_json, anti_fake_gps_mode, block_rooted_devices, enforce_device_binding FROM companies LIMIT 1`
      ).first<any>();
    } catch {
      comp = await c.env.DB.prepare(
        `SELECT name, legal_name, logo_url, address, phone, email, custom_domain, purelymail_domain FROM companies LIMIT 1`
      ).first<any>();
    }
    const hasPurelymailCreds = hasPurelymailConfig(c.env, comp);
    if (comp) {
      delete comp.purelymail_api_token;
      delete comp.purelymail_smtp_pass;
    }
    const hasDocuSealCreds = Boolean(
      c.env.DOCUSEAL_URL?.trim() && c.env.DOCUSEAL_API_TOKEN?.trim()
    );
    const modules = parseModulesConfig(comp?.modules_json, { hasDocuSealCreds, hasPurelymailCreds });
    const securityPolicy = {
      anti_fake_gps_mode: comp?.anti_fake_gps_mode || 'block',
      block_rooted_devices: Boolean(comp?.block_rooted_devices),
      enforce_device_binding: Boolean(comp?.enforce_device_binding),
    };
    const needsSetup = await checkNeedsSetup(c.env);
    if (needsSetup) {
      return c.json({
        company: null,
        demoMode: false,
        needsSetup: true,
      });
    }
    return c.json({
      company: comp ? { ...comp, modules, securityPolicy } : null,
      demoMode: isDemoEnv(c.env),
      needsSetup,
    });
  } catch (err: any) {
    return c.json({ company: null });
  }
});

function escapeIcsValue(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function nextDayCompact(dateISO: string): string {
  const ms = Date.parse(`${dateISO}T00:00:00Z`);
  if (Number.isNaN(ms)) return dateISO.replace(/-/g, '');
  return new Date(ms + 86_400_000).toISOString().slice(0, 10).replace(/-/g, '');
}

// Public Company & Personalized ICS Subscription Feed (holidays + personal TMS tasks & leave when token provided; never attendance)
app.get('/api/public/holidays.ics', async (c) => {
  const yearParam = c.req.query('year');
  const filterYear = yearParam && /^\d{4}$/.test(yearParam) ? parseInt(yearParam, 10) : null;
  const tokenParam = c.req.query('token');

  let tokenUser: { uid: string; eid: string | null; r: string; tid: string } | null = null;
  if (tokenParam) {
    tokenUser = await verifyCalendarIcsToken(c.env.JWT_SECRET, tokenParam);
    if (!tokenUser) {
      return c.text('Invalid calendar subscription token', 403);
    }
  }

  const [comp, holidaysRes] = await Promise.all([
    c.env.DB.prepare(`SELECT name, modules_json FROM companies LIMIT 1`).first<any>().catch(() => null),
    filterYear
      ? c.env.DB.prepare(
          `SELECT id, name, date, type, is_cuti_bersama_deducts_leave FROM holidays WHERE year = ? ORDER BY date ASC`
        )
          .bind(filterYear)
          .all<any>()
      : c.env.DB.prepare(
          `SELECT id, name, date, type, is_cuti_bersama_deducts_leave FROM holidays ORDER BY date ASC`
        ).all<any>(),
  ]);

  const modules = parseModulesConfig(comp?.modules_json);
  const companyName = (comp?.name && String(comp.name).trim()) || 'Company';
  const calName = tokenUser ? `${companyName} - My Work Calendar` : `${companyName} - Holidays`;
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//openHR//Company Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsValue(calName)}`,
    'X-WR-TIMEZONE:Asia/Jakarta',
  ];

  for (const h of holidaysRes.results || []) {
    const dateISO = String(h.date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) continue;
    const startCompact = dateISO.replace(/-/g, '');
    const endCompact = nextDayCompact(dateISO);
    const typeLabel =
      h.type === 'cuti_bersama'
        ? h.is_cuti_bersama_deducts_leave === 1
          ? 'Collective Leave (Cuti Bersama - Deducts Annual Leave)'
          : 'Collective Leave (Cuti Bersama)'
        : h.type === 'company'
          ? 'Company Holiday'
          : 'National Holiday';

    lines.push(
      'BEGIN:VEVENT',
      `UID:hol-${String(h.id || startCompact)}@openhr`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endCompact}`,
      `SUMMARY:${escapeIcsValue(String(h.name || 'Holiday'))}`,
      `DESCRIPTION:${escapeIcsValue(typeLabel)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    );
  }

  if (tokenUser?.eid) {
    // Include personalized approved/pending leave (if leave module enabled)
    if (modules.leave) {
      try {
        const leaveRows = await c.env.DB.prepare(
          `SELECT l.id, l.start_date, l.end_date, l.status, l.reason,
                  lt.name_en, lt.name_id
           FROM leave_requests l
           LEFT JOIN leave_types lt ON l.leave_type_id = lt.id
           WHERE l.employee_id = ? AND l.status IN ('approved', 'pending')`
        )
          .bind(tokenUser.eid)
          .all<any>();

        for (const lv of leaveRows.results || []) {
          const startISO = String(lv.start_date || '').slice(0, 10);
          const endISO = String(lv.end_date || startISO).slice(0, 10);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(startISO)) continue;
          const startCompact = startISO.replace(/-/g, '');
          const endCompact = nextDayCompact(endISO);
          const leaveName = lv.name_en || lv.name_id || 'Leave';
          lines.push(
            'BEGIN:VEVENT',
            `UID:leave-${String(lv.id)}@openhr`,
            `DTSTAMP:${dtStamp}`,
            `DTSTART;VALUE=DATE:${startCompact}`,
            `DTEND;VALUE=DATE:${endCompact}`,
            `SUMMARY:${escapeIcsValue(`Leave: ${leaveName} (${lv.status})`)}`,
            `DESCRIPTION:${escapeIcsValue(lv.reason ? String(lv.reason) : leaveName)}`,
            'TRANSP:OPAQUE',
            'END:VEVENT'
          );
        }
      } catch {
        // ignore if leave tables unavailable
      }
    }

    // Include personalized TMS task deadlines for this specific user (if tasks module enabled)
    if (modules.tasks) {
      try {
        const taskRows = await c.env.DB.prepare(
          `SELECT id, reference_no, title, description, status, priority, category, due_at,
                  assignor_id, assignee_id, watchers_json
           FROM tasks
           ORDER BY due_at ASC`
        ).all<any>();

        for (const t of taskRows.results || []) {
          let watchers: string[] = [];
          try {
            watchers = t.watchers_json ? JSON.parse(t.watchers_json) : [];
          } catch {
            watchers = [];
          }
          const isForUser =
            t.assignee_id === tokenUser.eid ||
            t.assignor_id === tokenUser.eid ||
            (Array.isArray(watchers) && watchers.includes(tokenUser.eid));
          if (!isForUser) continue;

          const dueStr = String(t.due_at || '').trim();
          const dateISO = dueStr.slice(0, 10);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) continue;
          if (filterYear && parseInt(dateISO.slice(0, 4), 10) !== filterYear) continue;

          const timeMatch = dueStr.match(/^\d{4}-\d{2}-\d{2}[ T](\d{2}):(\d{2})/);
          const compactDate = dateISO.replace(/-/g, '');
          const summaryText = `[TMS${t.reference_no ? ` ${t.reference_no}` : ''}] ${t.title}`;
          const descParts = [
            `Status: ${t.status}`,
            t.priority ? `Priority: ${t.priority}` : '',
            t.description ? String(t.description) : '',
          ].filter(Boolean);

          lines.push('BEGIN:VEVENT', `UID:tms-${String(t.id)}@openhr`, `DTSTAMP:${dtStamp}`);
          if (timeMatch) {
            const hh = timeMatch[1];
            const mm = timeMatch[2];
            lines.push(
              `DTSTART;TZID=Asia/Jakarta:${compactDate}T${hh}${mm}00`,
              `DTEND;TZID=Asia/Jakarta:${compactDate}T${hh}${mm}00`
            );
          } else {
            lines.push(
              `DTSTART;VALUE=DATE:${compactDate}`,
              `DTEND;VALUE=DATE:${nextDayCompact(dateISO)}`
            );
          }
          lines.push(
            `SUMMARY:${escapeIcsValue(summaryText)}`,
            `DESCRIPTION:${escapeIcsValue(descParts.join('\\n'))}`,
            'TRANSP:OPAQUE',
            'END:VEVENT'
          );
        }
      } catch {
        // ignore if tasks table unavailable
      }
    }
  }

  lines.push('END:VCALENDAR', '');

  return new Response(lines.join('\r\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="${tokenUser ? 'my-work-calendar.ics' : 'company-holidays.ics'}"`,
      'Cache-Control': tokenUser ? 'private, max-age=300' : 'public, max-age=3600',
    },
  });
});

// Public Mobile App Version Check (for Android ESS in-app update prompt)
app.get('/api/public/app-version', async (c) => {
  try {
    const row = await c.env.DB.prepare(
      `SELECT android_latest_version_code, android_latest_version_name, android_apk_url, android_release_notes FROM companies LIMIT 1`
    ).first<any>();
    return c.json({
      version_code: Number(row?.android_latest_version_code || 1),
      version_name: row?.android_latest_version_name || '1.0.0',
      apk_url: row?.android_apk_url || null,
      release_notes: row?.android_release_notes || null,
    });
  } catch {
    return c.json({ version_code: 1, version_name: '1.0.0', apk_url: null, release_notes: null });
  }
});

// Public Mobile App Connect Info (returns LAN URL in local dev, or configured domain in prod)
app.get('/api/public/connect-info', async (c) => {
  const devLan = c.env.DEV_LAN_URL?.trim();
  if (devLan) {
    return c.json({ url: devLan });
  }
  try {
    const comp = await c.env.DB.prepare(`SELECT custom_domain FROM companies LIMIT 1`).first<any>();
    const rawDomain = comp?.custom_domain?.trim();
    if (rawDomain) {
      const url = rawDomain.startsWith('http://') || rawDomain.startsWith('https://')
        ? rawDomain.replace(/\/+$/, '')
        : `https://${rawDomain.replace(/\/+$/, '')}`;
      return c.json({ url });
    }
  } catch {
    // ignore DB errors
  }
  return c.json({ url: null });
});

async function servePublicLogo(c: any, key: string) {
  try {
    const file = await getFile(c.env, key);
    if (!file) {
      return c.json({ error: 'Logo not found' }, 404);
    }
    c.header('Content-Type', file.contentType || 'image/png');
    c.header('Cache-Control', 'public, max-age=86400');
    return c.body(file.data as any);
  } catch {
    return c.json({ error: 'Logo not found' }, 404);
  }
}

// Public Company Icon & Full Document Logo binary endpoints
app.get('/api/public/company-logo', (c) => servePublicLogo(c, 'company/logo'));
app.get('/api/public/company-document-logo', (c) => servePublicLogo(c, 'company/document-logo'));
app.get('/api/public/company-login-banner', (c) => servePublicLogo(c, 'company/login-banner'));

// Public Employee ID Card Linktree Profile & Photo (UUID slug or HMAC-signed ID)
app.get('/api/public/id-card/:slug', async (c) => {
  const slug = c.req.param('slug');
  const token = c.req.query('token') || '';

  const selectCols = `
    SELECT e.id, e.nik, e.full_name, e.job_title, e.employment_status, e.lifecycle_status, e.join_date, e.photo_key,
           e.card_uuid, e.card_bio, e.card_links_json, e.company_email,
           d.name as department_name, b.name as branch_name,
           l.code as level_code, l.name as level_name, l.color as level_color
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.id
    LEFT JOIN branches b ON e.branch_id = b.id
    LEFT JOIN employee_levels l ON e.level_id = l.id
  `;

  let emp = await c.env.DB.prepare(`${selectCols} WHERE e.card_uuid = ?`).bind(slug).first<any>();
  let matchedByUuid = Boolean(emp);

  if (!emp) {
    const valid = await verifyBadgeToken(c.env.JWT_SECRET, slug, token);
    if (!valid) {
      return c.json({ error: 'Profile link not found or invalid.' }, 403);
    }
    emp = await c.env.DB.prepare(`${selectCols} WHERE e.id = ?`).bind(slug).first<any>();
  }

  if (!emp) {
    return c.json({ error: 'Employee card not found.' }, 404);
  }

  const comp = await c.env.DB.prepare(
    `SELECT name, legal_name, logo_url, primary_color, address, phone, email FROM companies LIMIT 1`
  ).first<any>();

  const isActive = ['active', 'probation', 'on_leave'].includes(String(emp.lifecycle_status || '').toLowerCase());
  const photoSlug = matchedByUuid ? emp.card_uuid : emp.id;
  const photoQuery = matchedByUuid ? '' : `?token=${encodeURIComponent(token)}`;
  let cardLinks: any[] = [];
  try {
    const parsed = emp.card_links_json ? JSON.parse(emp.card_links_json) : [];
    if (Array.isArray(parsed)) cardLinks = parsed;
  } catch {
    cardLinks = [];
  }

  return c.json({
    verified: true,
    active: isActive,
    employee: {
      id: matchedByUuid ? emp.card_uuid : emp.id,
      nik: emp.nik,
      full_name: emp.full_name,
      job_title: emp.job_title,
      department_name: emp.department_name,
      branch_name: emp.branch_name,
      employment_status: emp.employment_status,
      lifecycle_status: emp.lifecycle_status,
      join_date: emp.join_date,
      level_code: emp.level_code,
      level_name: emp.level_name,
      level_color: emp.level_color,
      card_bio: emp.card_bio || null,
      card_links: cardLinks,
      company_email: emp.company_email || null,
      photo_url: emp.photo_key ? `/api/public/id-card/${encodeURIComponent(photoSlug)}/photo${photoQuery}` : null,
    },
    company: comp || null,
  });
});

app.get('/api/public/id-card/:slug/photo', async (c) => {
  const slug = c.req.param('slug');
  const token = c.req.query('token') || '';

  let row = await c.env.DB.prepare(`SELECT photo_key FROM employees WHERE card_uuid = ?`)
    .bind(slug)
    .first<{ photo_key?: string | null }>();

  if (!row) {
    const valid = await verifyBadgeToken(c.env.JWT_SECRET, slug, token);
    if (!valid) return c.json({ error: 'Invalid badge token' }, 403);
    row = await c.env.DB.prepare(`SELECT photo_key FROM employees WHERE id = ?`)
      .bind(slug)
      .first<{ photo_key?: string | null }>();
  }

  if (!row?.photo_key) return c.json({ error: 'Photo not found' }, 404);

  const stored = await getFile(c.env, row.photo_key);
  if (!stored) return c.json({ error: 'Photo not found' }, 404);

  const normalized = normalizeStoredImage(stored);
  if (!normalized) return c.json({ error: 'Invalid image' }, 422);

  c.header('Content-Type', normalized.contentType || 'image/jpeg');
  c.header('Cache-Control', 'public, max-age=3600');
  return c.body(normalized.data as any);
});

// Public Petty Cash Report Verification & Viewing (token-signed)
app.get('/api/public/petty-cash/:id', async (c) => {
  const id = c.req.param('id');
  const token = c.req.query('token') || '';

  const valid = await verifyPettyCashToken(c.env.JWT_SECRET, id, token);
  if (!valid) {
    return c.json({ error: 'Invalid or expired verification token.' }, 403);
  }

  const [request, expensesResult, receiptsResult] = await Promise.all([
    c.env.DB.prepare(
      `SELECT p.id, p.reference_no, p.purpose, p.status, p.requested_amount,
              p.disbursed_amount, p.total_realized, p.variance,
              p.created_at, p.approved_at, p.report_submitted_at, p.report_reviewed_at,
              e.nik, e.full_name, e.job_title,
              d.name AS department_name,
              app.full_name AS approver_name,
              rev.full_name AS reviewer_name
       FROM petty_cash_requests p
       JOIN employees e ON e.id = p.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN users u_app ON p.approved_by = u_app.id
       LEFT JOIN employees app ON u_app.employee_id = app.id
       LEFT JOIN users u_rev ON p.report_reviewed_by = u_rev.id
       LEFT JOIN employees rev ON u_rev.employee_id = rev.id
       WHERE p.id = ?`
    )
      .bind(id)
      .first<any>(),
    c.env.DB.prepare(
      `SELECT id, request_id, expense_date, category, description, amount, vendor, notes, created_at
       FROM petty_cash_expenses
       WHERE request_id = ?
       ORDER BY expense_date ASC, created_at ASC`
    )
      .bind(id)
      .all<any>(),
    c.env.DB.prepare(
      `SELECT id, request_id, expense_id, file_name, mime_type, file_size, uploaded_at
       FROM petty_cash_receipts
       WHERE request_id = ?
       ORDER BY uploaded_at ASC`
    )
      .bind(id)
      .all<any>(),
  ]);

  if (!request) {
    return c.json({ error: 'Petty cash report not found.' }, 404);
  }

  const encodedToken = encodeURIComponent(token);
  const receipts = (receiptsResult.results || []).map((receipt: any) => ({
    ...receipt,
    url: `/api/public/petty-cash/${id}/receipts/${receipt.id}?token=${encodedToken}`,
  }));

  const expenses = (expensesResult.results || []).map((expense: any) => ({
    ...expense,
    receipts: receipts.filter((receipt: any) => receipt.expense_id === expense.id),
  }));

  return c.json({
    verified: true,
    request,
    expenses,
    totals: {
      requested_amount: Number(request.requested_amount || 0),
      disbursed_amount: Number(request.disbursed_amount ?? request.requested_amount ?? 0),
      total_realized: Number(request.total_realized || 0),
      variance: Number(request.variance || 0),
    },
  });
});

app.get('/api/public/petty-cash/:id/receipts/:receiptId', async (c) => {
  const id = c.req.param('id');
  const receiptId = c.req.param('receiptId');
  const token = c.req.query('token') || '';

  const valid = await verifyPettyCashToken(c.env.JWT_SECRET, id, token);
  if (!valid) {
    return c.json({ error: 'Invalid or expired verification token.' }, 403);
  }

  const receipt = await c.env.DB.prepare(
    `SELECT id, file_key, file_name, mime_type FROM petty_cash_receipts
     WHERE id = ? AND request_id = ?`
  )
    .bind(receiptId, id)
    .first<any>();
  if (!receipt) return c.json({ error: 'Receipt not found.' }, 404);

  const file = await getFile(c.env, receipt.file_key);
  if (!file) return c.json({ error: 'Receipt file not found.' }, 404);

  const contentType = file.contentType || receipt.mime_type || 'application/octet-stream';
  const isDoc =
    contentType.includes('spreadsheet') ||
    contentType.includes('excel') ||
    contentType.includes('csv') ||
    String(receipt.file_name || '').match(/\.(xlsx|xls|csv)$/i);

  c.header('Content-Type', contentType);
  c.header('Content-Disposition', `${isDoc ? 'attachment' : 'inline'}; filename="${receipt.file_name || 'receipt'}"`);
  c.header('Cache-Control', 'private, max-age=86400, stale-while-revalidate=604800');
  return c.body(file.data as any);
});

// Web app manifest (company-aware, required for a valid install prompt)
app.get('/api/manifest.webmanifest', async (c) => {
  let companyName = 'openHR';
  try {
    const needsSetup = await checkNeedsSetup(c.env);
    if (!needsSetup) {
      const comp = await c.env.DB.prepare(`SELECT name FROM companies LIMIT 1`).first<any>();
      if (comp?.name && String(comp.name).trim()) companyName = String(comp.name).trim();
    }
  } catch {
    // Fall back to the generic name when the DB is unavailable
  }

  const origin = new URL(c.req.url).origin;
  const cleaned = companyName.replace(/^(PT|CV|UD|TBK|NV|FIRMA)\.?\s+/i, '').trim();
  const shortName =
    cleaned.length <= 15 ? cleaned : (cleaned.split(/\s+/)[0] || 'HR').slice(0, 15);

  return c.json(
    {
      name: companyName,
      short_name: shortName,
      description: 'Sistem HR dan penggajian',
      lang: 'id',
      start_url: `${origin}/`,
      scope: `${origin}/`,
      display: 'standalone',
      orientation: 'portrait-primary',
      background_color: '#f8fafc',
      theme_color: '#10293D',
      icons: [
        { src: `${origin}/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: `${origin}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: `${origin}/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    200,
    { 'Content-Type': 'application/manifest+json' }
  );
});

// Module guards
app.use('/api/attendance/*', requireModule('attendance'));
app.use('/api/client-visits/*', requireModule('attendance'));
app.use('/api/leave/*', requireModule('leave'));
app.use('/api/shifts/*', requireModule('shifts'));
app.use('/api/payroll/*', requireModule('payroll'));
app.use('/api/kasbon/*', requireModule('claims'));
app.use('/api/petty-cash/*', requireModule('petty_cash'));
app.use('/api/purchase-requests/*', requireModule('purchase_requests'));
app.use('/api/office-expenses/*', requireModule('office_expenses'));
app.use('/api/tasks/*', requireModule('tasks'));
app.use('/api/announcements/*', requireModule('announcements'));
app.use('/api/assets/*', requireModule('assets'));
app.use('/api/offboarding/*', requireModule('offboarding'));
app.use('/api/performance/*', requireModule('performance'));
app.use('/api/recruitment/*', requireModule('recruitment'));
app.use('/api/disciplinary/*', requireModule('disciplinary'));
app.use('/api/training/*', requireModule('training'));
app.use('/api/benefits/*', requireModule('benefits'));
app.use('/api/feed/*', requireModule('feed'));
app.use('/api/surveys/*', requireModule('surveys'));
app.use('/api/tickets/*', requireModule('helpdesk'));
app.use('/api/timesheets/*', requireModule('timesheets'));
app.use('/api/travel/*', requireModule('travel'));
app.use('/api/reports/*', requireModule('reports'));
app.use('/api/hr/signing/*', requireModule('signing'));
app.use('/api/hr/documents/*', requireModule('signing'));

// Mount Routes
app.route('/api/auth', authRoutes);
app.route('/api/employees', employeeRoutes);
app.route('/api/attendance', attendanceRoutes);
app.route('/api/client-visits', clientVisitRoutes);
app.route('/api/leave', leaveRoutes);
app.route('/api/shifts', shiftRoutes);
app.route('/api/payroll', payrollRoutes);
app.route('/api/kasbon', kasbonRoutes);
app.route('/api/petty-cash', pettyCashRoutes);
app.route('/api/purchase-requests', purchaseRequestRoutes);
app.route('/api/office-expenses', officeExpensesRoutes);
app.route('/api/tasks', taskRoutes);
app.route('/api/announcements', announcementRoutes);
app.route('/api/assets', assetRoutes);
app.route('/api/offboarding', offboardingRoutes);
app.route('/api/performance', performanceRoutes);
app.route('/api/recruitment', recruitmentRoutes);
app.route('/api/disciplinary', disciplinaryRoutes);
app.route('/api/training', trainingRoutes);
app.route('/api/benefits', benefitRoutes);
app.route('/api/feed', feedRoutes);
app.route('/api/surveys', surveyRoutes);
app.route('/api/tickets', ticketRoutes);
app.route('/api/timesheets', timesheetRoutes);
app.route('/api/travel', travelRoutes);
app.route('/api/public/careers', careersRoutes);
app.route('/api/public/onboarding', onboardingPublicRoutes);
app.route('/api/public/sign', simpleSignPublicRoutes);
app.route('/api/simple-sign', simpleSignAdminRoutes);
app.route('/api/public/setup', setupRoutes);
app.route('/api/reports', reportRoutes);
app.route('/api/settings', settingsRoutes);
app.route('/api/levels', employeeLevelRoutes);
app.route('/api/templates', templateRoutes);
app.route('/api/hr', signingRoutes);

// DocuSeal webhook (unauthenticated; verified via HMAC signature header)
app.route('/webhooks', webhookRoutes);

// Demo-only manual reset endpoint (disabled / 404 in production)
app.post('/api/demo/reset', authMiddleware, requireRole(['owner_admin']), async (c) => {
  if (!isDemoEnv(c.env)) {
    return c.json({ error: 'Not found' }, 404);
  }
  const result = await resetDemoDatabase(c.env);
  return c.json({
    message: 'Demo environment reset to baseline.',
    ...result,
  });
});

// Public static legal pages (Privacy Policy, Terms, Data Deletion)
app.route('/', legalRoutes);

// Global Error Handler
app.onError((err, c) => {
  const requestId = c.get('requestId') || makeRequestId();
  c.header('X-Request-Id', requestId);
  const { message, stack } = formatErrorObject(err);
  let path = '';
  try {
    path = new URL(c.req.url).pathname;
  } catch {
    path = c.req.path;
  }
  const user = c.get('user') as any;

  const logTask = recordErrorLog(c.env, {
    requestId,
    level: 'error',
    source: 'server',
    method: c.req.method,
    path,
    statusCode: 500,
    message,
    stack,
    userId: user?.userId || null,
    userEmail: user?.email || null,
    userAgent: c.req.header('user-agent') || null,
  });
  try {
    c.executionCtx.waitUntil(logTask);
  } catch {
    // non-worker runtime
  }

  return c.json(
    {
      error: safeClientErrorMessage(err, requestId),
      request_id: requestId,
    },
    500
  );
});

// Static Assets Handler for Cloudflare Workers
app.all('*', async (c) => {
  if (c.env.ASSETS) {
    return await c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('openHR API is running. Frontend static assets are served during build or dev server.', 200);
});

export default {
  fetch: app.fetch,
  request: app.request.bind(app),
  async scheduled(_controller: ScheduledController, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil(
      Promise.all([
        runTmsReminders(env, { trigger: 'cron' }),
        runDemoDailyResetIfDue(env),
      ])
    );
  },
};
