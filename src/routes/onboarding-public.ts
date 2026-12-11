import { Hono } from 'hono';
import { Bindings } from '../types';
import { putFile, deleteFile } from '../services/storage';
import { requireModule } from '../middleware/modules';
import { makeId } from '../utils/id';

export const onboardingPublicRoutes = new Hono<{ Bindings: Bindings }>();

onboardingPublicRoutes.use('*', requireModule('recruitment'));

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_FILES_PER_INVITE = 12;
const ALLOWED_EXT = /\.(pdf|jpe?g|png)$/i;
export const ONBOARDING_DOC_TYPES = ['ktp', 'passport', 'npwp', 'kk', 'certificate', 'other'] as const;
const SINGLE_DOC_TYPES = new Set(['ktp', 'passport', 'npwp', 'kk']);

// Whitelisted fields the new hire may submit (everything else is dropped)
export const ONBOARDING_FIELDS = [
  'full_name',
  'nationality',
  'ktp_number',
  'passport_number',
  'passport_expiry_date',
  'npwp_number',
  'date_of_birth',
  'place_of_birth',
  'gender',
  'religion',
  'marital_status',
  'dependents',
  'address',
  'phone',
  'personal_email',
  'bank_name',
  'bank_account_number',
  'bank_account_holder',
  'bpjs_kesehatan_number',
  'bpjs_tk_number',
  'emergency_contact_name',
  'emergency_contact_phone',
  'emergency_contact_relation',
] as const;

function sanitizeFilename(name: string): string {
  const base = String(name || 'document').split(/[/\\]/).pop() || 'document';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return (cleaned || 'document').slice(0, 100);
}

async function loadInvite(c: any) {
  const token = String(c.req.param('token') || '').trim();
  if (!/^[a-f0-9]{48}$/.test(token)) return { error: 'Tautan tidak valid.', status: 404 as const };
  const invite = await c.env.DB.prepare(`SELECT * FROM onboarding_invites WHERE token = ?`).bind(token).first();
  if (!invite) return { error: 'Tautan tidak valid.', status: 404 as const };
  if (invite.status === 'cancelled') {
    return { error: 'Tautan ini sudah tidak berlaku. Hubungi HR.', status: 410 as const };
  }
  if (invite.status === 'converted') {
    return { error: 'Data Anda sudah diproses oleh HR. Terima kasih!', status: 410 as const };
  }
  if (invite.expires_at && invite.expires_at < new Date().toISOString().slice(0, 10)) {
    return { error: 'Tautan sudah kedaluwarsa. Hubungi HR untuk tautan baru.', status: 410 as const };
  }
  return { invite };
}

// Public: invite info + any previously submitted data (so the form can be edited until HR processes it)
onboardingPublicRoutes.get('/:token', async (c) => {
  const res = await loadInvite(c);
  if ('error' in res) return c.json({ error: res.error }, res.status);
  const { invite } = res;

  const [company, files] = await Promise.all([
    c.env.DB.prepare(`SELECT name, legal_name FROM companies LIMIT 1`).first<any>(),
    c.env.DB.prepare(
      `SELECT id, doc_type, file_name, file_size FROM onboarding_invite_files WHERE invite_id = ? ORDER BY uploaded_at ASC`
    )
      .bind(invite.id)
      .all<any>(),
  ]);

  let saved: Record<string, any> = {};
  try {
    saved = invite.data_json ? JSON.parse(invite.data_json) : {};
  } catch {
    saved = {};
  }

  return c.json({
    company: { name: company?.name || company?.legal_name || 'openHR' },
    invite: {
      full_name: invite.full_name,
      email: invite.email,
      phone: invite.phone,
      job_title: invite.job_title,
      status: invite.status,
      expires_at: invite.expires_at,
    },
    data: saved,
    files: files.results || [],
  });
});

// Public: submit / update details
onboardingPublicRoutes.post('/:token', async (c) => {
  const res = await loadInvite(c);
  if ('error' in res) return c.json({ error: res.error }, res.status);
  const { invite } = res;

  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') return c.json({ error: 'Data tidak valid.' }, 400);

  const data: Record<string, any> = {};
  for (const key of ONBOARDING_FIELDS) {
    const raw = (body as any)[key];
    if (raw === undefined || raw === null) continue;
    data[key] = String(raw).trim().slice(0, 300);
  }

  const isForeign = data.nationality && !/^(indonesia|indonesian|wni|id)$/i.test(data.nationality);
  const required: [string, string][] = [
    ['full_name', 'Nama lengkap'],
    ['date_of_birth', 'Tanggal lahir'],
    ['place_of_birth', 'Tempat lahir'],
    ['gender', 'Jenis kelamin'],
    ['marital_status', 'Status pernikahan'],
    ['address', 'Alamat'],
    ['phone', 'No. telepon'],
    ['personal_email', 'Email pribadi'],
    ['bank_name', 'Nama bank'],
    ['bank_account_number', 'No. rekening'],
    ['bank_account_holder', 'Nama pemilik rekening'],
  ];
  required.push(isForeign ? ['passport_number', 'No. paspor'] : ['ktp_number', 'No. KTP']);
  for (const [key, label] of required) {
    if (!data[key]) return c.json({ error: `${label} wajib diisi.` }, 400);
  }
  if (!['male', 'female'].includes(data.gender)) return c.json({ error: 'Jenis kelamin tidak valid.' }, 400);
  if (!['single', 'married', 'widowed', 'divorced'].includes(data.marital_status)) {
    return c.json({ error: 'Status pernikahan tidak valid.' }, 400);
  }
  if (!/^\S+@\S+\.\S+$/.test(data.personal_email)) return c.json({ error: 'Email pribadi tidak valid.' }, 400);
  if (data.ktp_number && !isForeign && !/^\d{16}$/.test(data.ktp_number.replace(/\s+/g, ''))) {
    return c.json({ error: 'No. KTP harus 16 digit.' }, 400);
  }
  if (data.ktp_number) data.ktp_number = data.ktp_number.replace(/\s+/g, '');

  await c.env.DB.prepare(
    `UPDATE onboarding_invites
     SET data_json = ?, status = 'submitted', submitted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(JSON.stringify(data), invite.id)
    .run();

  return c.json({ submitted: true });
});

// Public: upload a supporting document (KTP / passport / NPWP / KK / certificate)
onboardingPublicRoutes.post('/:token/files', async (c) => {
  const res = await loadInvite(c);
  if ('error' in res) return c.json({ error: res.error }, res.status);
  const { invite } = res;

  const form = await c.req.parseBody();
  const file = form['file'] as any;
  const docType = String(form['doc_type'] || 'other');
  if (!file || typeof file.arrayBuffer !== 'function') return c.json({ error: 'File tidak ditemukan.' }, 400);
  if (!(ONBOARDING_DOC_TYPES as readonly string[]).includes(docType)) {
    return c.json({ error: 'Jenis dokumen tidak valid.' }, 400);
  }

  const fileName = sanitizeFilename(file.name);
  if (!ALLOWED_EXT.test(fileName)) return c.json({ error: 'Format file harus PDF, JPG, atau PNG.' }, 400);
  const buffer: ArrayBuffer = await file.arrayBuffer();
  if (buffer.byteLength === 0) return c.json({ error: 'File kosong.' }, 400);
  if (buffer.byteLength > MAX_FILE_BYTES) return c.json({ error: 'Ukuran file maksimal 5 MB.' }, 400);

  const existing = await c.env.DB.prepare(
    `SELECT id, doc_type, file_key FROM onboarding_invite_files WHERE invite_id = ?`
  )
    .bind(invite.id)
    .all<any>();
  const rows = existing.results || [];

  const replaced = SINGLE_DOC_TYPES.has(docType) ? rows.filter((r) => r.doc_type === docType) : [];
  if (rows.length - replaced.length >= MAX_FILES_PER_INVITE) {
    return c.json({ error: 'Jumlah dokumen sudah mencapai batas.' }, 400);
  }

  const id = makeId('obf');
  const fileKey = `onboarding/${invite.id}/${Date.now()}-${fileName}`;
  const mime = String(file.type || 'application/octet-stream');
  await putFile(c.env, { key: fileKey, data: buffer, contentType: mime });
  await c.env.DB.prepare(
    `INSERT INTO onboarding_invite_files (id, invite_id, doc_type, file_name, file_key, file_size, mime_type)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, invite.id, docType, fileName, fileKey, buffer.byteLength, mime)
    .run();

  for (const old of replaced) {
    await c.env.DB.prepare(`DELETE FROM onboarding_invite_files WHERE id = ?`).bind(old.id).run();
    await deleteFile(c.env, old.file_key).catch(() => {});
  }

  return c.json({ id, doc_type: docType, file_name: fileName, file_size: buffer.byteLength }, 201);
});

// Public: remove an uploaded document
onboardingPublicRoutes.delete('/:token/files/:fileId', async (c) => {
  const res = await loadInvite(c);
  if ('error' in res) return c.json({ error: res.error }, res.status);
  const row = await c.env.DB.prepare(
    `SELECT id, file_key FROM onboarding_invite_files WHERE id = ? AND invite_id = ?`
  )
    .bind(c.req.param('fileId'), res.invite.id)
    .first<any>();
  if (!row) return c.json({ error: 'Dokumen tidak ditemukan.' }, 404);
  await c.env.DB.prepare(`DELETE FROM onboarding_invite_files WHERE id = ?`).bind(row.id).run();
  await deleteFile(c.env, row.file_key).catch(() => {});
  return c.json({ deleted: true });
});
