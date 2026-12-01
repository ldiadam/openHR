import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/index';
import { createMockD1 } from './d1-mock';
import { signJwt } from '../src/middleware/auth';

const SECRET = 'openhr-test-secret-0123456789abcdef';

function createEnv() {
  return {
    DB: createMockD1(),
    JWT_SECRET: SECRET,
    ENVIRONMENT: 'test',
  };
}

async function tokenFor(role: 'owner_admin' | 'finance' | 'employee') {
  return signJwt(
    {
      userId: `usr-${role}`,
      tenantId: 'default',
      employeeId: role === 'employee' ? 'emp-003' : 'emp-001',
      email: `${role}@company.id`,
      name: role,
      role,
    },
    SECRET
  );
}

async function req(env: any, path: string, init: RequestInit = {}, token?: string) {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return app.fetch(new Request(`http://localhost${path}`, { ...init, headers }), env);
}

describe('Monthly Office Expense Planner', () => {
  it('blocks regular employees from accessing office expenses', async () => {
    const env = createEnv();
    const empToken = await tokenFor('employee');
    const res = await req(env, '/api/office-expenses/entries?month=2026-12', {}, empToken);
    assert.equal(res.status, 403);
  });

  it('creates recurring plans, generates monthly entries idempotently, and tracks payments', async () => {
    const env = createEnv();
    const finToken = await tokenFor('finance');

    // 1. Create monthly internet plan due on day 31 (tests clamping in Feb)
    const plan1Res = await req(
      env,
      '/api/office-expenses/plans',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Internet Biznet',
          category: 'internet_telecom',
          vendor: 'Biznet',
          estimated_amount: 1000000,
          due_day: 31,
          frequency: 'monthly',
          start_month: '2026-01',
          payment_method: 'transfer',
        }),
      },
      finToken
    );
    assert.equal(plan1Res.status, 201);

    // 2. Create quarterly maintenance plan starting 2026-01
    const plan2Res = await req(
      env,
      '/api/office-expenses/plans',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Service AC Kantor',
          category: 'building_maintenance',
          estimated_amount: 600000,
          due_day: 10,
          frequency: 'quarterly',
          start_month: '2026-01',
        }),
      },
      finToken
    );
    assert.equal(plan2Res.status, 201);

    // 3. Generate for 2026-02: only monthly plan matches, due_date clamped to 2026-02-28
    const genFeb = await req(
      env,
      '/api/office-expenses/entries/generate',
      { method: 'POST', body: JSON.stringify({ month: '2026-02' }) },
      finToken
    );
    assert.equal(genFeb.status, 200);
    const genFebJson = (await genFeb.json()) as any;
    assert.equal(genFebJson.generatedCount, 1);

    // Re-running generate for 2026-02 is idempotent
    const genFebAgain = await req(
      env,
      '/api/office-expenses/entries/generate',
      { method: 'POST', body: JSON.stringify({ month: '2026-02' }) },
      finToken
    );
    assert.equal(((await genFebAgain.json()) as any).generatedCount, 0);

    // Generate for 2026-04: both monthly and quarterly match (diff = 3)
    const genApr = await req(
      env,
      '/api/office-expenses/entries/generate',
      { method: 'POST', body: JSON.stringify({ month: '2026-04' }) },
      finToken
    );
    assert.equal(((await genApr.json()) as any).generatedCount, 2);

    // Inspect 2026-02 entries
    const febList = await (await req(env, '/api/office-expenses/entries?month=2026-02', {}, finToken)).json() as any;
    assert.equal(febList.entries.length, 1);
    assert.equal(febList.entries[0].due_date, '2026-02-28');
    assert.equal(febList.summary.plannedTotal, 1000000);
    assert.equal(febList.summary.remainingTotal, 1000000);

    // 4. Add a one-off expense in 2026-02
    const addOneOff = await req(
      env,
      '/api/office-expenses/entries',
      {
        method: 'POST',
        body: JSON.stringify({
          month: '2026-02',
          title: 'Beli Galon & Kopi',
          category: 'supplies',
          planned_amount: 300000,
          due_date: '2026-02-15',
        }),
      },
      finToken
    );
    assert.equal(addOneOff.status, 201);

    // 5. Mark internet entry as paid with actual_amount = 950000
    const payRes = await req(
      env,
      `/api/office-expenses/entries/${febList.entries[0].id}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          status: 'paid',
          actual_amount: 950000,
          reference_no: 'TRF-2026-02-01',
        }),
      },
      finToken
    );
    assert.equal(payRes.status, 200);

    const febAfter = await (await req(env, '/api/office-expenses/entries?month=2026-02', {}, finToken)).json() as any;
    assert.equal(febAfter.summary.plannedTotal, 1300000);
    assert.equal(febAfter.summary.paidTotal, 950000);
    assert.equal(febAfter.summary.remainingTotal, 300000);
    assert.equal(febAfter.summary.variance, 50000);
    assert.equal(febAfter.summary.paidCount, 1);
  });
});
