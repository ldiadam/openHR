import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import app from '../src/index';
import { createMockD1 } from './d1-mock';
import { signJwt } from '../src/middleware/auth';

const JWT_SECRET = 'openhr-secret-key-change-in-production-min-32-chars-long';

// 1x1 transparent PNG
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function createEnv() {
  const db: any = createMockD1();
  const r2Map = new Map<string, { body: Uint8Array; httpMetadata?: any }>();
  const R2 = {
    async put(key: string, value: any, opts?: any) {
      const bytes =
        value instanceof Uint8Array
          ? value
          : value instanceof ArrayBuffer
            ? new Uint8Array(value)
            : new Uint8Array(Buffer.from(value));
      r2Map.set(key, { body: bytes, httpMetadata: opts?.httpMetadata });
    },
    async get(key: string) {
      const item = r2Map.get(key);
      if (!item) return null;
      return {
        httpMetadata: item.httpMetadata,
        async arrayBuffer() {
          return item.body.buffer.slice(item.body.byteOffset, item.body.byteOffset + item.body.byteLength);
        },
      };
    },
    async delete(key: string) {
      r2Map.delete(key);
    },
  };
  return { db, env: { DB: db, R2, JWT_SECRET, APP_URL: 'http://localhost:8787' } };
}

async function req(env: any, path: string, options: RequestInit = {}, token?: string) {
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  return app.fetch(new Request(`http://localhost${path}`, { ...options, headers }), env);
}

const adminToken = () =>
  signJwt(
    {
      userId: 'usr-admin-1',
      email: 'admin@openhr.id',
      role: 'owner_admin',
      employeeId: 'emp-001',
      tenantId: 'default',
      name: 'Admin Utama',
    },
    JWT_SECRET
  );

describe('Simple Public E-Sign for Onboarding (Dual-Party)', () => {
  it('supports Director/Manager + New Hire signing in any order and stamps both onto the PDF', async () => {
    const { env } = createEnv();
    const admJwt = await adminToken();

    const samplePdf = await PDFDocument.create();
    const p = samplePdf.addPage([595, 842]);
    p.drawText('Offer Letter - Budi Santoso', { x: 50, y: 780, size: 16 });
    const pdfBytes = await samplePdf.save();
    const pdfBase64 = Buffer.from(pdfBytes).toString('base64');

    // 1. HR creates dual-party sign request
    const createRes = await req(
      env,
      '/api/simple-sign',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Offer Letter — Budi Santoso',
          signer_name: 'Budi Santoso',
          signer_email: 'budi@example.com',
          company_signer_name: 'Rinaldi Director',
          company_signer_title: 'Managing Director',
          company_signer_email: 'director@company.com',
          file_name: 'Offer_Letter_Budi.pdf',
          pdf_base64: pdfBase64,
          send_email: false,
        }),
      },
      admJwt
    );
    assert.equal(createRes.status, 201);
    const created: any = await createRes.json();
    assert.match(created.token, /^[a-f0-9]{48}$/);
    assert.match(created.company_token, /^[a-f0-9]{48}$/);
    assert.notEqual(created.token, created.company_token);
    assert.ok(created.link.endsWith(`/sign/${created.token}`));
    assert.ok(created.company_link.endsWith(`/sign/${created.company_token}`));

    // 2. Director opens their link & signs first -> partially_signed
    const dirMetaRes = await req(env, `/api/public/sign/${created.company_token}`);
    assert.equal(dirMetaRes.status, 200);
    const dirMeta: any = await dirMetaRes.json();
    assert.equal(dirMeta.request.current_role, 'company');
    assert.equal(dirMeta.request.current_signed, false);

    const dirSignRes = await req(env, `/api/public/sign/${created.company_token}/submit`, {
      method: 'POST',
      body: JSON.stringify({
        signer_name: 'Rinaldi Director',
        signature_base64: TINY_PNG_DATA_URL,
        agreed: true,
      }),
    });
    assert.equal(dirSignRes.status, 200);
    const dirSigned: any = await dirSignRes.json();
    assert.equal(dirSigned.status, 'partially_signed');

    // 3. Employee opens their link -> sees Director already signed, signs -> signed!
    const empMetaRes = await req(env, `/api/public/sign/${created.token}`);
    assert.equal(empMetaRes.status, 200);
    const empMeta: any = await empMetaRes.json();
    assert.equal(empMeta.request.current_role, 'employee');
    assert.equal(empMeta.request.current_signed, false);
    assert.ok(empMeta.request.company_signer.signed_at);

    const empSignRes = await req(env, `/api/public/sign/${created.token}/submit`, {
      method: 'POST',
      body: JSON.stringify({
        signer_name: 'Budi Santoso',
        signature_base64: TINY_PNG_DATA_URL,
        agreed: true,
      }),
    });
    assert.equal(empSignRes.status, 200);
    const empSigned: any = await empSignRes.json();
    assert.equal(empSigned.status, 'signed');

    // 4. Reject repeat signing by employee
    const repeatRes = await req(env, `/api/public/sign/${created.token}/submit`, {
      method: 'POST',
      body: JSON.stringify({
        signer_name: 'Budi Santoso',
        signature_base64: TINY_PNG_DATA_URL,
        agreed: true,
      }),
    });
    assert.equal(repeatRes.status, 400);

    // 5. Final signed PDF has 2 pages (original + dual-party signature certificate)
    const dlRes = await req(env, `/api/public/sign/${created.token}/signed-pdf`);
    assert.equal(dlRes.status, 200);
    const parsedSigned = await PDFDocument.load(new Uint8Array(await dlRes.arrayBuffer()));
    assert.equal(parsedSigned.getPageCount(), 2);

    // 6. HR download signed PDF
    const hrDlRes = await req(env, `/api/simple-sign/${created.id}/signed-pdf`, {}, admJwt);
    assert.equal(hrDlRes.status, 200);
  });
});
