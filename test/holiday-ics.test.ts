import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/index';
import { createMockD1 } from './d1-mock';
import { signJwt } from '../src/middleware/auth';
import { parseIcsHolidays } from '../src/routes/leave';

const SECRET = 'openhr-test-secret-0123456789abcdef';

const SAMPLE_ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Test//Holidays//EN
BEGIN:VEVENT
DTSTART;VALUE=DATE:20260818
DTEND;VALUE=DATE:20260819
SUMMARY:Hari Kemerdekaan Tambahan\, Libur Nasional
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20261110
DTEND;VALUE=DATE:20261112
SUMMARY:Cuti Bersama Perusahaan
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20270101
DTEND;VALUE=DATE:20270102
SUMMARY:Tahun Baru 2027 Masehi
END:VEVENT
END:VCALENDAR`;

describe('Holiday ICS Parser & Import API', () => {
  it('parses single-day, multi-day, and year-filtered ICS events', () => {
    const events2026 = parseIcsHolidays(SAMPLE_ICS, 2026);
    assert.equal(events2026.length, 3);
    assert.deepEqual(events2026[0], {
      date: '2026-08-18',
      name: 'Hari Kemerdekaan Tambahan, Libur Nasional',
      type: 'national',
    });
    assert.deepEqual(events2026[1], {
      date: '2026-11-10',
      name: 'Cuti Bersama Perusahaan',
      type: 'cuti_bersama',
    });
    assert.deepEqual(events2026[2], {
      date: '2026-11-11',
      name: 'Cuti Bersama Perusahaan',
      type: 'cuti_bersama',
    });
  });

  it('previews, imports without duplicates, and deletes holidays', async () => {
    const db = createMockD1();
    const env = { DB: db, JWT_SECRET: SECRET, ENVIRONMENT: 'test' };
    const adminToken = await signJwt(
      { userId: 'usr-admin', tenantId: 'default', employeeId: 'emp-001', email: 'admin@company.id', name: 'Admin', role: 'owner_admin' },
      SECRET
    );

    const previewRes = await app.fetch(
      new Request('http://localhost/api/leave/holidays/import-ics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ ics_content: SAMPLE_ICS, year: 2026, preview: true }),
      }),
      env as any
    );
    assert.equal(previewRes.status, 200);
    const previewJson = (await previewRes.json()) as any;
    assert.equal(previewJson.totalParsed, 3);

    const importRes = await app.fetch(
      new Request('http://localhost/api/leave/holidays/import-ics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ ics_content: SAMPLE_ICS, year: 2026 }),
      }),
      env as any
    );
    assert.equal(importRes.status, 200);
    const importJson = (await importRes.json()) as any;
    assert.equal(importJson.importedCount, 3);

    // Re-importing skips duplicates
    const dupRes = await app.fetch(
      new Request('http://localhost/api/leave/holidays/import-ics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ ics_content: SAMPLE_ICS, year: 2026 }),
      }),
      env as any
    );
    const dupJson = (await dupRes.json()) as any;
    assert.equal(dupJson.importedCount, 0);
    assert.equal(dupJson.skippedCount, 3);

    const listRes = await app.fetch(
      new Request('http://localhost/api/leave/holidays?year=2026', {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      env as any
    );
    const listJson = (await listRes.json()) as any;
    const xmas = listJson.holidays.find((h: any) => h.date === '2026-08-18');
    assert.ok(xmas);
    assert.equal(xmas.type, 'national');
    assert.equal(xmas.is_cuti_bersama_deducts_leave, 0);

    const jointHol = listJson.holidays.find((h: any) => h.date === '2026-11-10');
    assert.ok(jointHol);
    assert.equal(jointHol.type, 'cuti_bersama');
    assert.equal(jointHol.is_cuti_bersama_deducts_leave, 1);

    const delRes = await app.fetch(
      new Request(`http://localhost/api/leave/holidays/${xmas.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      env as any
    );
    assert.equal(delRes.status, 200);

    // Public ICS subscription feed (unauthenticated, holidays only, no attendance)
    const pubIcsRes = await app.fetch(
      new Request('http://localhost/api/public/holidays.ics?year=2026'),
      env as any
    );
    assert.equal(pubIcsRes.status, 200);
    assert.ok(pubIcsRes.headers.get('content-type')?.includes('text/calendar'));
    const pubIcsText = await pubIcsRes.text();
    assert.ok(pubIcsText.includes('BEGIN:VCALENDAR'));
    assert.ok(pubIcsText.includes('SUMMARY:Cuti Bersama Perusahaan'));
    assert.ok(!pubIcsText.includes('attendance'));
  });
});
