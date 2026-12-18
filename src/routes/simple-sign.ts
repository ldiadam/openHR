import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { decodeBase64Image, deleteFile, getFile, putFile } from '../services/storage';
import { sha256Hex, SignatureBlockInput, stampSignatureOnPdf } from '../services/simple-sign-pdf';
import { sendEmail } from '../services/smtp';
import { makeId } from '../utils/id';

export const simpleSignPublicRoutes = new Hono<{ Bindings: Bindings }>();
export const simpleSignAdminRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_SIG_BYTES = 2 * 1024 * 1024; // 2 MB

function newSignToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function safePdfName(name: string): string {
  const base = String(name || 'document.pdf').split(/[/\\]/).pop() || 'document.pdf';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  const withExt = cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned || 'document'}.pdf`;
  return withExt.slice(0, 120);
}

function decodeBase64Pdf(raw: string): Uint8Array | null {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^data:application\/pdf;base64,/i, '')
    .replace(/\s+/g, '');
  if (!cleaned) return null;
  try {
    const bin = atob(cleaned);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function buildSignLink(c: any, token: string): string {
  const origin = new URL(c.req.url).origin;
  return `${origin}/sign/${token}`;
}

async function sendSignRequestEmail(
  c: any,
  opts: {
    signerName: string;
    signerEmail: string;
    roleLabel: string;
    title: string;
    expiresAt: string;
    link: string;
  }
): Promise<boolean> {
  try {
    const comp: any = await c.env.DB.prepare(`SELECT name, legal_name FROM companies LIMIT 1`).first();
    const companyName = comp?.name || comp?.legal_name || 'openHR';
    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:560px;margin:0 auto;color:#0f172a;line-height:1.6;">
        <h2 style="margin:0 0 8px;">${companyName}</h2>
        <p>Halo <strong>${opts.signerName}</strong> (${opts.roleLabel}),</p>
        <p>Anda diminta untuk meninjau dan menandatangani dokumen berikut secara elektronik:</p>
        <p style="padding:12px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-weight:600;">${opts.title}</p>
        <p style="margin:20px 0;">
          <a href="${opts.link}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">
            Buka &amp; Tanda Tangani Dokumen
          </a>
        </p>
        <p style="font-size:12px;color:#64748b;">Tautan ini berlaku hingga ${opts.expiresAt}. Jika tombol tidak berfungsi, salin tautan ini:<br/>${opts.link}</p>
      </div>
    `;
    const result = await sendEmail(c.env, {
      to: opts.signerEmail,
      subject: `[${companyName}] Permintaan Tanda Tangan: ${opts.title}`,
      text: `Halo ${opts.signerName}, silakan buka tautan berikut untuk menandatangani ${opts.title}: ${opts.link}`,
      html,
      type: 'signing_request',
    });
    return Boolean((result as any)?.sent ?? result);
  } catch {
    return false;
  }
}

function toBytes(data: any): Uint8Array {
  return data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
}

// ============================================================================
// PUBLIC ROUTES (/api/public/sign/*) — No login required
// ============================================================================

async function loadPublicSignRow(c: any) {
  const token = String(c.req.param('token') || '').trim();
  if (!/^[a-f0-9]{48}$/.test(token)) {
    return { error: 'Tautan tanda tangan tidak valid.', status: 404 as const };
  }
  const row: any = await c.env.DB.prepare(
    `SELECT * FROM simple_sign_requests WHERE token = ? OR company_token = ?`
  )
    .bind(token, token)
    .first();
  if (!row) {
    return { error: 'Tautan tanda tangan tidak ditemukan.', status: 404 as const };
  }
  if (row.status === 'cancelled') {
    return { error: 'Permintaan tanda tangan ini sudah dibatalkan oleh HR.', status: 410 as const };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (row.status !== 'signed' && row.expires_at && row.expires_at < today) {
    return { error: 'Tautan tanda tangan sudah kedaluwarsa. Hubungi HR untuk tautan baru.', status: 410 as const };
  }
  const role: 'company' | 'employee' = row.company_token && row.company_token === token ? 'company' : 'employee';
  return { row, role, token };
}

// 1. Public metadata
simpleSignPublicRoutes.get('/:token', async (c) => {
  const res = await loadPublicSignRow(c);
  if ('error' in res) return c.json({ error: res.error }, res.status);
  const { row, role, token } = res;

  const comp: any = await c.env.DB.prepare(`SELECT name, legal_name, logo_url FROM companies LIMIT 1`).first();
  const hasCompanySigner = Boolean(row.company_token && row.company_signer_name);
  const currentSigned = role === 'company' ? Boolean(row.company_signed_at) : Boolean(row.signed_at);
  const currentName = role === 'company' ? row.company_signer_name : row.signer_name;
  const currentEmail = role === 'company' ? row.company_signer_email : row.signer_email;
  const currentTitle = role === 'company' ? row.company_signer_title || 'Director / Manager' : 'New Hire / Employee';

  return c.json({
    company: {
      name: comp?.name || comp?.legal_name || 'openHR',
      logo_url: comp?.logo_url || null,
    },
    request: {
      id: row.id,
      title: row.title,
      current_role: role,
      current_role_label: currentTitle,
      current_signer_name: currentName,
      current_signer_email: currentEmail,
      current_signed: currentSigned,
      signer_name: currentName,
      signer_email: currentEmail,
      status: row.status, // pending | partially_signed | signed
      expires_at: row.expires_at,
      original_file_name: row.original_file_name,
      original_sha256: row.original_sha256,
      signed_by_name: row.signed_by_name,
      signed_at: row.signed_at,
      company_signer: hasCompanySigner
        ? {
            name: row.company_signer_name,
            title: row.company_signer_title || 'Director / Manager',
            email: row.company_signer_email,
            signed_by_name: row.company_signed_by_name,
            signed_at: row.company_signed_at,
          }
        : null,
      employee_signer: {
        name: row.signer_name,
        email: row.signer_email,
        signed_by_name: row.signed_by_name,
        signed_at: row.signed_at,
      },
      pdf_url: `/api/public/sign/${token}/pdf`,
      signed_pdf_url: row.signed_pdf_key ? `/api/public/sign/${token}/signed-pdf` : null,
    },
  });
});

// 2. Public PDF stream (shows latest stamped PDF if partially/fully signed, else original)
simpleSignPublicRoutes.get('/:token/pdf', async (c) => {
  const res = await loadPublicSignRow(c);
  if ('error' in res) return c.json({ error: res.error }, res.status);
  const { row } = res;

  const key = row.signed_pdf_key || row.original_pdf_key;
  const file = await getFile(c.env, key);
  if (!file) return c.json({ error: 'File dokumen tidak ditemukan.' }, 404);

  const safeName = safePdfName(row.original_file_name);
  return new Response(file.data as any, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

// 3. Public signed PDF download
simpleSignPublicRoutes.get('/:token/signed-pdf', async (c) => {
  const res = await loadPublicSignRow(c);
  if ('error' in res) return c.json({ error: res.error }, res.status);
  const { row } = res;

  if (!row.signed_pdf_key) {
    return c.json({ error: 'Dokumen belum ditandatangani.' }, 404);
  }

  const file = await getFile(c.env, row.signed_pdf_key);
  if (!file) return c.json({ error: 'File bertanda tangan tidak ditemukan.' }, 404);

  const signedName = safePdfName(row.original_file_name).replace(/\.pdf$/i, '_Signed.pdf');
  return new Response(file.data as any, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${signedName}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

// 4. Public submit signature (supports both company director/manager and employee in any order)
simpleSignPublicRoutes.post('/:token/submit', async (c) => {
  const res = await loadPublicSignRow(c);
  if ('error' in res) return c.json({ error: res.error }, res.status);
  const { row, role, token } = res;

  const alreadySignedByThisRole = role === 'company' ? Boolean(row.company_signed_at) : Boolean(row.signed_at);
  if (alreadySignedByThisRole) {
    return c.json({ error: 'Anda sudah menandatangani dokumen ini.' }, 400);
  }

  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Data tidak valid.' }, 400);
  }

  const defaultName = role === 'company' ? row.company_signer_name : row.signer_name;
  const signerName = String((body as any).signer_name || defaultName || '').trim();
  if (!signerName) return c.json({ error: 'Nama lengkap penanda tangan wajib diisi.' }, 400);
  if ((body as any).agreed !== true) {
    return c.json({ error: 'Anda harus menyetujui pernyataan tanda tangan elektronik.' }, 400);
  }

  const sigRaw = String((body as any).signature_base64 || '').trim();
  const decodedSig = decodeBase64Image(sigRaw);
  if (!decodedSig || decodedSig.bytes.byteLength === 0) {
    return c.json({ error: 'Tanda tangan wajib diisi.' }, 400);
  }
  if (decodedSig.bytes.byteLength > MAX_SIG_BYTES) {
    return c.json({ error: 'Ukuran gambar tanda tangan maksimal 2 MB.' }, 400);
  }

  const origFile = await getFile(c.env, row.original_pdf_key);
  if (!origFile) return c.json({ error: 'Dokumen asli tidak ditemukan.' }, 404);
  const origBytes = toBytes(origFile.data);

  const comp: any = await c.env.DB.prepare(`SELECT name, legal_name FROM companies LIMIT 1`).first();
  const companyName = comp?.name || comp?.legal_name || 'openHR';
  const signedAtIso = new Date().toISOString();
  const signerIp =
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    null;
  const signerUa = (c.req.header('user-agent') || '').slice(0, 240) || null;
  const docSha = row.original_sha256 || (await sha256Hex(origBytes));

  // Save this party's signature image
  const sigKey =
    role === 'company'
      ? `simple-sign/${row.id}/signature-company.png`
      : `simple-sign/${row.id}/signature-employee.png`;
  await putFile(c.env, { key: sigKey, data: decodedSig.bytes, contentType: decodedSig.contentType });

  // Load other party's signature if already signed
  const hasCompanySigner = Boolean(row.company_token && row.company_signer_name);
  let companySigBytes: Uint8Array | null = role === 'company' ? decodedSig.bytes : null;
  let companySigCt: string | null = role === 'company' ? decodedSig.contentType : null;
  let employeeSigBytes: Uint8Array | null = role === 'employee' ? decodedSig.bytes : null;
  let employeeSigCt: string | null = role === 'employee' ? decodedSig.contentType : null;

  if (role === 'employee' && row.company_signature_key) {
    const otherFile = await getFile(c.env, row.company_signature_key);
    if (otherFile) {
      companySigBytes = toBytes(otherFile.data);
      companySigCt = otherFile.contentType || 'image/png';
    }
  } else if (role === 'company' && row.signature_image_key) {
    const otherFile = await getFile(c.env, row.signature_image_key);
    if (otherFile) {
      employeeSigBytes = toBytes(otherFile.data);
      employeeSigCt = otherFile.contentType || 'image/png';
    }
  }

  const companySignedAt = role === 'company' ? signedAtIso : row.company_signed_at;
  const companySignedByName = role === 'company' ? signerName : row.company_signed_by_name;
  const companySignerIp = role === 'company' ? signerIp : row.company_signer_ip;

  const employeeSignedAt = role === 'employee' ? signedAtIso : row.signed_at;
  const employeeSignedByName = role === 'employee' ? signerName : row.signed_by_name;
  const employeeSignerIp = role === 'employee' ? signerIp : row.signer_ip;

  const signers: SignatureBlockInput[] = [];
  if (hasCompanySigner) {
    signers.push({
      roleLabel: 'For & on behalf of Company',
      signerName: companySignedByName || row.company_signer_name,
      signerTitle: row.company_signer_title || 'Director / Manager',
      signerEmail: row.company_signer_email,
      signedAtIso: companySignedAt,
      signerIp: companySignerIp,
      signatureBytes: companySigBytes,
      signatureContentType: companySigCt,
    });
  }
  signers.push({
    roleLabel: 'Accepted & Agreed by Employee',
    signerName: employeeSignedByName || row.signer_name,
    signerTitle: 'Employee / New Hire',
    signerEmail: row.signer_email,
    signedAtIso: employeeSignedAt,
    signerIp: employeeSignerIp,
    signatureBytes: employeeSigBytes,
    signatureContentType: employeeSigCt,
  });

  const signedPdfBytes = await stampSignatureOnPdf({
    originalPdfBytes: origBytes,
    companyName,
    documentTitle: row.title,
    documentSha256: docSha,
    referenceId: row.id,
    signers,
  });

  const signedPdfKey = `simple-sign/${row.id}/signed.pdf`;
  await putFile(c.env, { key: signedPdfKey, data: signedPdfBytes, contentType: 'application/pdf' });

  const allSigned = hasCompanySigner
    ? Boolean(companySignedAt && employeeSignedAt)
    : Boolean(employeeSignedAt);
  const nextStatus = allSigned ? 'signed' : 'partially_signed';

  if (role === 'company') {
    await c.env.DB.prepare(
      `UPDATE simple_sign_requests
       SET status = ?,
           signed_pdf_key = ?,
           company_signature_key = ?,
           company_signed_by_name = ?,
           company_signed_at = ?,
           company_signer_ip = ?,
           original_sha256 = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
      .bind(nextStatus, signedPdfKey, sigKey, signerName, signedAtIso, signerIp, docSha, row.id)
      .run();
  } else {
    await c.env.DB.prepare(
      `UPDATE simple_sign_requests
       SET status = ?,
           signed_pdf_key = ?,
           signature_image_key = ?,
           signed_by_name = ?,
           signed_at = ?,
           signer_ip = ?,
           signer_user_agent = ?,
           original_sha256 = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
      .bind(nextStatus, signedPdfKey, sigKey, signerName, signedAtIso, signerIp, signerUa, docSha, row.id)
      .run();
  }

  return c.json({
    signed: true,
    status: nextStatus,
    current_role: role,
    signed_by_name: signerName,
    signed_at: signedAtIso,
    signed_pdf_url: `/api/public/sign/${token}/signed-pdf`,
    message: allSigned
      ? 'Semua pihak telah menandatangani dokumen.'
      : 'Tanda tangan Anda tersimpan. Menunggu tanda tangan pihak lainnya.',
  });
});

// ============================================================================
// ADMIN / HR ROUTES (/api/simple-sign/*)
// ============================================================================

simpleSignAdminRoutes.use('*', authMiddleware, requireRole(['owner_admin', 'manager']));

// 1. Create a simple sign request (supports 1 or 2 signers: Director/Manager + Employee)
simpleSignAdminRoutes.post('/', async (c) => {
  const user = c.get('user');
  const ct = (c.req.header('content-type') || '').toLowerCase();

  let title = '';
  let signerName = '';
  let signerEmail = '';
  let companySignerName = '';
  let companySignerTitle = 'Director';
  let companySignerEmail = '';
  let inviteId: string | null = null;
  let expiresDays = 14;
  let sendEmailFlag = true;
  let fileName = 'Offer_Letter.pdf';
  let pdfBytes: Uint8Array | null = null;

  if (ct.includes('multipart/form-data')) {
    const form = await c.req.formData().catch(() => null);
    if (!form) return c.json({ error: 'FormData tidak valid.' }, 400);
    const file = form.get('file') as File | null;
    if (!file || typeof file.arrayBuffer !== 'function') {
      return c.json({ error: 'File PDF wajib dipilih.' }, 400);
    }
    if (file.size > MAX_PDF_BYTES) {
      return c.json({ error: 'Ukuran PDF maksimal 25 MB.' }, 400);
    }
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      return c.json({ error: 'File harus berformat PDF.' }, 400);
    }
    pdfBytes = new Uint8Array(await file.arrayBuffer());
    fileName = safePdfName(file.name);
    title = String(form.get('title') || file.name.replace(/\.pdf$/i, '')).trim();
    signerName = String(form.get('signer_name') || '').trim();
    signerEmail = String(form.get('signer_email') || '').trim();
    companySignerName = String(form.get('company_signer_name') || '').trim();
    companySignerTitle = String(form.get('company_signer_title') || 'Director').trim() || 'Director';
    companySignerEmail = String(form.get('company_signer_email') || '').trim();
    inviteId = String(form.get('invite_id') || '').trim() || null;
    expiresDays = Math.min(Math.max(Number(form.get('expires_days') || 14) || 14, 1), 60);
    sendEmailFlag = String(form.get('send_email') ?? 'true') !== 'false';
  } else {
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== 'object') return c.json({ error: 'Body JSON tidak valid.' }, 400);
    title = String(body.title || '').trim();
    signerName = String(body.signer_name || '').trim();
    signerEmail = String(body.signer_email || '').trim();
    companySignerName = String(body.company_signer_name || '').trim();
    companySignerTitle = String(body.company_signer_title || 'Director').trim() || 'Director';
    companySignerEmail = String(body.company_signer_email || '').trim();
    inviteId = body.invite_id ? String(body.invite_id).trim() : null;
    expiresDays = Math.min(Math.max(Number(body.expires_days || 14) || 14, 1), 60);
    sendEmailFlag = body.send_email !== false;
    fileName = safePdfName(body.file_name || `${title || 'Offer_Letter'}.pdf`);
    pdfBytes = decodeBase64Pdf(body.pdf_base64 || '');
  }

  if (!title) return c.json({ error: 'Judul dokumen wajib diisi.' }, 400);
  if (!signerName) return c.json({ error: 'Nama karyawan penanda tangan wajib diisi.' }, 400);
  if (!pdfBytes || pdfBytes.byteLength === 0) {
    return c.json({ error: 'File PDF wajib disediakan.' }, 400);
  }
  if (pdfBytes.byteLength > MAX_PDF_BYTES) {
    return c.json({ error: 'Ukuran PDF maksimal 25 MB.' }, 400);
  }

  const id = makeId('sgn');
  const token = newSignToken();
  const companyToken = companySignerName ? newSignToken() : null;
  const originalKey = `simple-sign/${id}/original.pdf`;
  const sha256 = await sha256Hex(pdfBytes);
  const expiresAt = new Date(Date.now() + expiresDays * 86400000).toISOString().slice(0, 10);

  await putFile(c.env, { key: originalKey, data: pdfBytes, contentType: 'application/pdf' });

  await c.env.DB.prepare(
    `INSERT INTO simple_sign_requests (
       id, tenant_id, token, company_token, invite_id, title,
       signer_name, signer_email,
       company_signer_name, company_signer_title, company_signer_email,
       status, original_pdf_key, original_file_name, original_sha256,
       expires_at, created_by
     ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      token,
      companyToken,
      inviteId,
      title,
      signerName,
      signerEmail || null,
      companySignerName || null,
      companySignerName ? companySignerTitle : null,
      companySignerEmail || null,
      originalKey,
      fileName,
      sha256,
      expiresAt,
      user.employeeId || user.userId
    )
    .run();

  const link = buildSignLink(c, token);
  const companyLink = companyToken ? buildSignLink(c, companyToken) : null;

  let employeeEmailSent = false;
  let companyEmailSent = false;
  if (sendEmailFlag) {
    if (signerEmail) {
      employeeEmailSent = await sendSignRequestEmail(c, {
        signerName,
        signerEmail,
        roleLabel: 'Karyawan / Kandidat',
        title,
        expiresAt,
        link,
      });
    }
    if (companyLink && companySignerEmail) {
      companyEmailSent = await sendSignRequestEmail(c, {
        signerName: companySignerName,
        signerEmail: companySignerEmail,
        roleLabel: companySignerTitle,
        title,
        expiresAt,
        link: companyLink,
      });
    }
  }

  return c.json(
    {
      id,
      token,
      link,
      company_token: companyToken,
      company_link: companyLink,
      status: 'pending',
      expires_at: expiresAt,
      email_sent: employeeEmailSent || companyEmailSent,
      employee_email_sent: employeeEmailSent,
      company_email_sent: companyEmailSent,
    },
    201
  );
});

// 2. Resend signing email(s)
simpleSignAdminRoutes.post('/:id/resend', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({} as any));
  const target = String(body?.target || 'both'); // 'employee' | 'company' | 'both'

  const row = await c.env.DB.prepare(`SELECT * FROM simple_sign_requests WHERE id = ?`).bind(id).first<any>();
  if (!row) return c.json({ error: 'Permintaan tanda tangan tidak ditemukan.' }, 404);
  if (row.status === 'cancelled' || row.status === 'signed') {
    return c.json({ error: 'Permintaan ini sudah tidak aktif.' }, 400);
  }

  let employeeSent = false;
  let companySent = false;
  if ((target === 'both' || target === 'employee') && row.signer_email && !row.signed_at) {
    employeeSent = await sendSignRequestEmail(c, {
      signerName: row.signer_name,
      signerEmail: row.signer_email,
      roleLabel: 'Karyawan / Kandidat',
      title: row.title,
      expiresAt: row.expires_at,
      link: buildSignLink(c, row.token),
    });
  }
  if ((target === 'both' || target === 'company') && row.company_token && row.company_signer_email && !row.company_signed_at) {
    companySent = await sendSignRequestEmail(c, {
      signerName: row.company_signer_name,
      signerEmail: row.company_signer_email,
      roleLabel: row.company_signer_title || 'Director / Manager',
      title: row.title,
      expiresAt: row.expires_at,
      link: buildSignLink(c, row.company_token),
    });
  }

  return c.json({
    employee_email_sent: employeeSent,
    company_email_sent: companySent,
    email_sent: employeeSent || companySent,
  });
});

// 3. List sign requests
simpleSignAdminRoutes.get('/', async (c) => {
  const inviteId = c.req.query('invite_id');
  const query = inviteId
    ? `SELECT * FROM simple_sign_requests WHERE invite_id = ? ORDER BY created_at DESC LIMIT 50`
    : `SELECT * FROM simple_sign_requests ORDER BY created_at DESC LIMIT 100`;
  const res = inviteId
    ? await c.env.DB.prepare(query).bind(inviteId).all<any>()
    : await c.env.DB.prepare(query).all<any>();

  const requests = (res.results || []).map((r) => ({
    ...r,
    link: buildSignLink(c, r.token),
    company_link: r.company_token ? buildSignLink(c, r.company_token) : null,
  }));
  return c.json({ requests });
});

// 4. Download signed PDF (HR)
simpleSignAdminRoutes.get('/:id/signed-pdf', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(`SELECT * FROM simple_sign_requests WHERE id = ?`).bind(id).first<any>();
  if (!row) return c.json({ error: 'Permintaan tanda tangan tidak ditemukan.' }, 404);
  if (!row.signed_pdf_key) {
    return c.json({ error: 'Dokumen belum ditandatangani.' }, 400);
  }
  const file = await getFile(c.env, row.signed_pdf_key);
  if (!file) return c.json({ error: 'File tidak ditemukan.' }, 404);

  const signedName = safePdfName(row.original_file_name).replace(/\.pdf$/i, '_Signed.pdf');
  return new Response(file.data as any, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${signedName}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

// 5. Cancel a sign request
simpleSignAdminRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(`SELECT * FROM simple_sign_requests WHERE id = ?`).bind(id).first<any>();
  if (!row) return c.json({ error: 'Permintaan tanda tangan tidak ditemukan.' }, 404);
  if (row.status === 'signed') {
    return c.json({ error: 'Dokumen yang sudah ditandatangani tidak dapat dibatalkan.' }, 400);
  }

  await c.env.DB.prepare(
    `UPDATE simple_sign_requests SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
  )
    .bind(id)
    .run();

  if (row.original_pdf_key) {
    await deleteFile(c.env, row.original_pdf_key).catch(() => {});
  }
  return c.json({ cancelled: true });
});
