import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import XLSX from 'xlsx-js-style';
import app from '../src/index';
import { createMockD1 } from './d1-mock';
import { signJwt } from '../src/middleware/auth';

const JWT_SECRET = 'openhr-secret-key-change-in-production-min-32-chars-long';

function createEnv() {
  const db: any = createMockD1();
  return { db, env: { DB: db, JWT_SECRET, APP_URL: 'http://localhost:8787' } };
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

const employeeToken = () =>
  signJwt(
    {
      userId: 'usr-004',
      email: 'agus.setiawan@nusantara.id',
      role: 'employee',
      employeeId: 'emp-004',
      tenantId: 'default',
      name: 'Agus Setiawan',
    },
    JWT_SECRET
  );

describe('Purchase Requests & Claim-template Excel export', () => {
  it('creates a multi-item purchase request, approves, marks purchased, and exports Excel using Claim template', async () => {
    const { env } = createEnv();
    const empJwt = await employeeToken();
    const admJwt = await adminToken();

    // 1. Employee submits a Purchase Request for furniture
    const createRes = await req(
      env,
      '/api/purchase-requests',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Meeting Room Furniture',
          vendor_name: 'IKEA Indonesia',
          needed_by_date: '2026-12-20',
          priority: 'high',
          purpose: 'Replace worn-out meeting room chairs and table',
          items: [
            {
              description: 'Ergonomic Office Chair',
              category: 'Furniture & Equipment',
              quantity: 4,
              unit_price: 1250000,
              cost_centre: 'OPS-HQ',
              remarks: 'Black mesh',
            },
            {
              description: 'Conference Table 240cm',
              category: 'Furniture & Equipment',
              quantity: 1,
              unit_price: 4500000,
              cost_centre: 'OPS-HQ',
            },
          ],
        }),
      },
      empJwt
    );

    assert.equal(createRes.status, 201);
    const created: any = await createRes.json();
    assert.match(created.reference_no, /^PR-\d{6}-001$/);
    assert.equal(created.total_amount, 9500000);
    assert.equal(created.status, 'pending');

    // 2. Detail includes both line items
    const detailRes = await req(env, `/api/purchase-requests/${created.id}`, {}, empJwt);
    assert.equal(detailRes.status, 200);
    const detail: any = await detailRes.json();
    assert.equal(detail.items.length, 2);
    assert.equal(detail.request.total_amount, 9500000);

    // 3. Employee cannot approve their own PR
    const forbiddenApprove = await req(env, `/api/purchase-requests/${created.id}/approve`, { method: 'POST' }, empJwt);
    assert.equal(forbiddenApprove.status, 403);

    // 4. Admin approves and marks as purchased
    const approveRes = await req(env, `/api/purchase-requests/${created.id}/approve`, { method: 'POST' }, admJwt);
    assert.equal(approveRes.status, 200);

    const buyRes = await req(
      env,
      `/api/purchase-requests/${created.id}/mark-purchased`,
      { method: 'POST', body: JSON.stringify({ notes: 'PO #2026-120' }) },
      admJwt
    );
    assert.equal(buyRes.status, 200);

    // 5. Export single PR Excel using the Claim Sheet template
    const xlsRes = await req(env, `/api/purchase-requests/${created.id}/export-excel`, {}, admJwt);
    assert.equal(xlsRes.status, 200);
    assert.match(
      xlsRes.headers.get('Content-Type') || '',
      /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/
    );
    const buf = new Uint8Array(await xlsRes.arrayBuffer());
    const wb = XLSX.read(buf, { type: 'array' });
    assert.ok(wb.SheetNames.includes('Purchase Request'));
    const sheet = wb.Sheets['Purchase Request'];
    const text = JSON.stringify(XLSX.utils.sheet_to_json(sheet, { header: 1 }));
    assert.ok(text.includes('Ergonomic Office Chair (4 × 1,250,000)'));
    assert.ok(text.includes('Conference Table 240cm'));
    assert.ok(text.includes('PURCHASE REQUEST'));

    // 6. Export monthly PR Excel
    const monthXlsRes = await req(env, `/api/purchase-requests/export-excel?month=2026-12`, {}, admJwt);
    assert.equal(monthXlsRes.status, 200);
    const monthWb = XLSX.read(new Uint8Array(await monthXlsRes.arrayBuffer()), { type: 'array' });
    assert.ok(monthWb.SheetNames.includes('Purchase Requests'));
  });
});
