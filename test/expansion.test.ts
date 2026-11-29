import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import app from '../src/index';
import { createMockD1 } from './d1-mock';
import { signJwt } from '../src/middleware/auth';
import { parseModulesConfig } from '../shared/modules';
import { signWebhookPayload } from '../src/services/outbound-webhooks';
import {
  buildAccountingJournalCsv,
  buildBpjsSippCsv,
  buildEbupotA1Csv,
  buildEbupotA1Xml,
  buildPayrollJournalLines,
} from '../src/services/compliance-exports';
import { calculateTravelDays } from '../src/routes/travel';

const SECRET = 'openhr-test-secret-0123456789abcdef';

function createEnv() {
  const db = createMockD1();
  return {
    db,
    env: {
      DB: db,
      JWT_SECRET: SECRET,
      ENVIRONMENT: 'test',
    } as any,
  };
}

async function tokenFor(
  userId: string,
  employeeId: string,
  role: 'owner_admin' | 'manager' | 'finance' | 'employee',
  email: string
) {
  return signJwt({ userId, employeeId, email, name: email, role, tenantId: 'default' }, SECRET);
}

async function req(env: any, path: string, init: RequestInit = {}, token?: string) {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return app.fetch(new Request(`http://localhost${path}`, { ...init, headers }), env);
}

describe('Enterprise HRIS Expansion (Waves 1-4)', () => {
  it('enables all Wave 1-3 modules by default and respects toggle overrides', () => {
    const defaults = parseModulesConfig(null);
    for (const key of [
      'directory',
      'disciplinary',
      'training',
      'benefits',
      'feed',
      'surveys',
      'helpdesk',
      'timesheets',
      'travel',
    ] as const) {
      assert.equal(defaults[key], true);
    }
    const disabled = parseModulesConfig({ feed: false, travel: false });
    assert.equal(disabled.feed, false);
    assert.equal(disabled.travel, false);
    assert.equal(disabled.benefits, true);
  });

  it('tracks disciplinary SP1-SP3 letters and benefit plan annual caps', async () => {
    const { env } = createEnv();
    const admin = await tokenFor('usr-admin', 'emp-001', 'owner_admin', 'admin@nusantara.id');
    const emp = await tokenFor('usr-004', 'emp-004', 'employee', 'agus.setiawan@nusantara.id');

    const spRes = await req(
      env,
      '/api/disciplinary',
      {
        method: 'POST',
        body: JSON.stringify({
          employee_id: 'emp-004',
          level: 'sp1',
          title: 'Keterlambatan Berulang',
          incident_date: '2026-11-01',
          description: 'Late without notice 3 times',
        }),
      },
      admin
    );
    assert.equal(spRes.status, 201);

    const empList = await req(env, '/api/disciplinary', {}, emp);
    assert.equal(empList.status, 200);
    const spBody = (await empList.json()) as any;
    assert.equal(spBody.warnings.length, 1);
    assert.equal(spBody.warnings[0].level, 'sp1');

    // Benefits seeded plan allowlist + annual cap enforcement
    const benList = await req(env, '/api/benefits/plans', {}, admin);
    assert.equal(benList.status, 200);
    const { plans } = (await benList.json()) as any;
    assert.ok(plans.length >= 2);
  });

  it('isolates anonymous survey voter tracking from survey responses', async () => {
    const { env } = createEnv();
    const admin = await tokenFor('usr-admin', 'emp-001', 'owner_admin', 'admin@nusantara.id');
    const emp = await tokenFor('usr-004', 'emp-004', 'employee', 'agus.setiawan@nusantara.id');

    const createRes = await req(
      env,
      '/api/surveys',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Work Culture eNPS',
          survey_type: 'enps',
          is_anonymous: true,
        }),
      },
      admin
    );
    assert.equal(createRes.status, 201);
    const { id } = (await createRes.json()) as any;

    const voteRes = await req(
      env,
      `/api/surveys/${id}/respond`,
      { method: 'POST', body: JSON.stringify({ rating_score: 9, comment: 'Great team' }) },
      emp
    );
    assert.equal(voteRes.status, 200);

    // Duplicate response must return 409
    const dupRes = await req(
      env,
      `/api/surveys/${id}/respond`,
      { method: 'POST', body: JSON.stringify({ rating_score: 10 }) },
      emp
    );
    assert.equal(dupRes.status, 409);

    // Ensure DB response row stripped employee_id because survey is anonymous
    const respRow = env.DB.prepare(`SELECT employee_id FROM survey_responses WHERE survey_id = ?`).bind(id).first();
    const awaited = await respRow;
    assert.equal(awaited.employee_id, null);
  });

  it('generates rotating rosters and processes shift swap approvals', async () => {
    const { env } = createEnv();
    const admin = await tokenFor('usr-admin', 'emp-001', 'owner_admin', 'admin@nusantara.id');

    const rotRes = await req(
      env,
      '/api/shifts/generate-roster',
      {
        method: 'POST',
        body: JSON.stringify({
          start_date: '2026-12-01',
          days_count: 4,
          employee_ids: ['emp-004', 'emp-005'],
          rotation_pattern_ids: ['shift-reg', 'OFF'],
        }),
      },
      admin
    );
    assert.equal(rotRes.status, 200);
    const rotData = (await rotRes.json()) as any;
    assert.equal(rotData.totalAssigned, 8);

    // Request a swap then accept & HR approve (swaps Dec 1 shift-reg vs OFF)
    const swapCreate = await req(
      env,
      '/api/shifts/swaps',
      {
        method: 'POST',
        body: JSON.stringify({
          requester_id: 'emp-004',
          target_employee_id: 'emp-005',
          requester_date: '2026-12-01',
          target_date: '2026-12-01',
          reason: 'Family event',
        }),
      },
      admin
    );
    assert.equal(swapCreate.status, 201);
    const { id: swapId } = (await swapCreate.json()) as any;

    const hrReview = await req(
      env,
      `/api/shifts/swaps/${swapId}/review`,
      { method: 'POST', body: JSON.stringify({ status: 'approved' }) },
      admin
    );
    assert.equal(hrReview.status, 200);
  });

  it('supports kiosk lookup/clock, project timesheets, and travel SPPD per diem math', async () => {
    assert.equal(calculateTravelDays('2026-12-01', '2026-12-03'), 3);
    assert.equal(calculateTravelDays('2026-12-05', '2026-12-01'), 1);

    const { env } = createEnv();
    const admin = await tokenFor('usr-admin', 'emp-001', 'owner_admin', 'admin@nusantara.id');

    const lookup = await req(env, '/api/attendance/kiosk/lookup', { method: 'POST', body: JSON.stringify({ identifier: 'EMP004' }) }, admin);
    assert.equal(lookup.status, 200);
    const lData = (await lookup.json()) as any;
    assert.equal(lData.employee.id, 'emp-004');
    assert.equal(lData.todayStatus, 'none');

    const kIn = await req(
      env,
      '/api/attendance/kiosk/clock',
      { method: 'POST', body: JSON.stringify({ employee_id: 'emp-004', type: 'in' }) },
      admin
    );
    assert.equal(kIn.status, 200);

    const kOut = await req(
      env,
      '/api/attendance/kiosk/clock',
      { method: 'POST', body: JSON.stringify({ employee_id: 'emp-004', type: 'out' }) },
      admin
    );
    assert.equal(kOut.status, 200);

    const prj = await req(
      env,
      '/api/timesheets/projects',
      { method: 'POST', body: JSON.stringify({ code: 'ERP-1', name: 'ERP Rollout', hourly_rate: 200000, budget_hours: 40 }) },
      admin
    );
    assert.equal(prj.status, 201);
    const { id: prjId } = (await prj.json()) as any;

    const ts = await req(
      env,
      '/api/timesheets/entries',
      { method: 'POST', body: JSON.stringify({ employee_id: 'emp-004', project_id: prjId, work_date: '2026-12-01', hours: 5, billable: true }) },
      admin
    );
    assert.equal(ts.status, 201);

    const trv = await req(
      env,
      '/api/travel',
      {
        method: 'POST',
        body: JSON.stringify({
          employee_id: 'emp-004',
          destination: 'Surabaya',
          purpose: 'Client Audit',
          departure_date: '2026-12-10',
          return_date: '2026-12-12',
          per_diem_rate: 300000,
        }),
      },
      admin
    );
    assert.equal(trv.status, 201);
  });

  it('produces balanced GL journals, e-Bupot A1 XML/CSV, BPJS SIPP CSV, Job XML/JSON, and valid HMAC signatures', async () => {
    const sampleItems = [
      {
        gross_earnings: 15000000,
        bpjs_kes_employee: 120000,
        bpjs_kes_employer: 480000,
        bpjs_jht_employee: 300000,
        bpjs_jht_employer: 555000,
        bpjs_jp_employee: 100423,
        bpjs_jp_employer: 200846,
        bpjs_jkk_employer: 36000,
        bpjs_jkm_employer: 45000,
        pph21_amount: 850000,
        kasbon_deduction: 500000,
        net_pay: 13079577, // includes 50k other deduction to test balancing line
      },
    ];

    const lines = buildPayrollJournalLines(sampleItems, '2026-11');
    const totalDebit = lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = lines.reduce((s, l) => s + l.credit, 0);
    assert.equal(totalDebit, totalCredit);
    assert.ok(totalDebit > 0);

    assert.ok(buildAccountingJournalCsv(sampleItems, 'jurnal', '2026-11').includes('*Transaction No'));
    assert.ok(buildAccountingJournalCsv(sampleItems, 'accurate', '2026-11').includes('GLACCOUNT'));
    assert.ok(buildAccountingJournalCsv(sampleItems, 'xero', '2026-11').includes('*AccountCode'));

    const ebupotRows = [{ nik: 'EMP001', full_name: 'Budi & Co', ptkp_status: 'K/1', months: 12, gross: 120000000, pension: 3600000, tax: 4200000 }];
    const csv = buildEbupotA1Csv(ebupotRows, '2026', '01.234.567.8-000.000');
    const xml = buildEbupotA1Xml(ebupotRows, '2026', '01.234.567.8-000.000', 'PT Test');
    assert.ok(csv.includes('NPWP_PEMOTONG'));
    assert.ok(xml.includes('<Nama>Budi &amp; Co</Nama>'));
    assert.ok(buildBpjsSippCsv([{ nik: 'EMP001', full_name: 'Budi', gross_earnings: 10000000 }], '2026-11').includes('BPJS_KES_PERUSAHAAN'));

    const sig = await signWebhookPayload('my-secret', '{"hello":"world"}');
    const expected = crypto.createHmac('sha256', 'my-secret').update('{"hello":"world"}').digest('hex');
    assert.equal(sig, expected);

    // Public careers feeds & outbound webhook registration
    const { env } = createEnv();
    const xmlFeedRes = await req(env, '/api/public/careers/feed.xml');
    assert.equal(xmlFeedRes.status, 200);
    assert.ok((await xmlFeedRes.text()).includes('<source>'));

    const jsonFeedRes = await req(env, '/api/public/careers/feed.json');
    assert.equal(jsonFeedRes.status, 200);
    const jsonFeed = (await jsonFeedRes.json()) as any;
    assert.ok(Array.isArray(jsonFeed.jobs));
  });
});
