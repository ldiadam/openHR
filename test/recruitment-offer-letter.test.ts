import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/index';
import { createMockD1 } from './d1-mock';
import { signJwt } from '../src/middleware/auth';
import {
  applyCandidateToTemplate,
  buildDefaultOfferLetter,
  extractTemplateDefaults,
  syncOfferLetterFields,
} from '../client/src/utils/offerLetterPdf';

const JWT_SECRET = 'openhr-secret-key-change-in-production-min-32-chars-long';

describe('Offer Letter customization & employee document storage', () => {
  const db = createMockD1();
  const r2Store = new Map<string, { data: ArrayBuffer; contentType: string }>();
  const env = {
    DB: db,
    JWT_SECRET,
    APP_URL: 'http://localhost:8787',
    R2: {
      async put(key: string, value: ArrayBuffer, opts?: any) {
        r2Store.set(key, { data: value, contentType: opts?.httpMetadata?.contentType || 'application/octet-stream' });
      },
      async get(key: string) {
        const entry = r2Store.get(key);
        if (!entry) return null;
        return {
          arrayBuffer: async () => entry.data,
          httpMetadata: { contentType: entry.contentType },
        };
      },
      async delete(key: string) {
        r2Store.delete(key);
      },
    },
  };

  const adminTokenPromise = signJwt(
    { userId: 'usr-001', email: 'budi.santoso@nusantara.id', role: 'owner_admin', tenantId: 'default', name: 'Budi Santoso' },
    JWT_SECRET
  );

  it('builds fully customizable offer letter doc and preserves custom edits during quick sync', () => {
    const initial = buildDefaultOfferLetter({
      companyName: 'PT Nusantara Digital Kreasi',
      logoUrl: '/api/public/company/logo',
      agreementNo: 'OFF-2612-01',
      offerDate: '2026-12-11',
      candidateName: 'Rina Putri',
      icNumber: '3171012345670001',
      address: 'Jakarta Selatan',
      jobTitle: 'Backend Engineer',
      startDate: '2027-01-05',
      monthlySalary: 12000000,
      workingHours: 'Mon-Fri 09:00-18:00',
      jobScope: ['Build APIs', 'Maintain databases'],
      extraNotes: 'Transport allowance IDR 500,000',
    });

    assert.equal(initial.showLogo, true);
    assert.equal(initial.logoUrl, '/api/public/company/logo');
    assert.equal(initial.dateLabel, 'Date');
    assert.equal(initial.agreementHeading, 'Agreement between:');

    // Simulate user customizing header & a clause in full editor
    const customized = {
      ...initial,
      agreementLabel: 'Ref Surat Penawaran',
      dateLabel: 'Tanggal',
      agreementHeading: 'Disepakati oleh:',
      signLeftLabel: 'Karyawan: ________',
      blocks: initial.blocks.map((b, i) => (i === 0 ? { ...b, text: 'Ruang Lingkup Pekerjaan' } : b)),
    };

    const synced = syncOfferLetterFields(customized, {
      companyName: 'PT Nusantara Digital Kreasi',
      logoUrl: '/api/public/company/logo',
      agreementNo: 'OFF-2612-02',
      offerDate: '2026-12-12',
      candidateName: 'Rina Putri',
      icNumber: '3171012345670001',
      address: 'Jakarta Selatan',
      jobTitle: 'Senior Backend Engineer',
      startDate: '2027-01-10',
      monthlySalary: 15000000,
      workingHours: 'Mon-Fri 09:00-18:00',
      jobScope: ['Architect services'],
      extraNotes: 'Meal + transport allowance',
    });

    assert.equal(synced.agreementLabel, 'Ref Surat Penawaran');
    assert.equal(synced.dateLabel, 'Tanggal');
    assert.equal(synced.agreementHeading, 'Disepakati oleh:');
    assert.equal(synced.signLeftLabel, 'Karyawan: ________');
    assert.equal(synced.blocks[0].text, 'Ruang Lingkup Pekerjaan');
    assert.equal(synced.agreementNo, 'OFF-2612-02');
    assert.ok(synced.blocks.some((b) => b.id === 'salary' && b.text.includes('15')));
    assert.ok(synced.blocks.some((b) => b.id === 'job_scope_bullets' && b.text === 'Architect services'));
  });

  it('stores offer letter PDF in employee_documents on invite convert and marks task done', async () => {
    const token = await adminTokenPromise;
    const inviteId = 'inv-test-001';
    db._rawDb
      .prepare(
        `INSERT INTO onboarding_invites (id, token, full_name, email, phone, job_title, status, expires_at, data_json, created_by)
         VALUES (?, 'tok-test-001', 'Sari Melati', 'sari@example.com', '08123456789', 'Product Designer', 'submitted', '2027-01-01', ?, 'usr-001')`
      )
      .run(
        inviteId,
        JSON.stringify({
          full_name: 'Sari Melati',
          ktp_number: '3171000011112222',
          date_of_birth: '1996-05-10',
          place_of_birth: 'Bandung',
          gender: 'female',
          marital_status: 'single',
          address: 'Jl. Merdeka 10',
          personal_email: 'sari@example.com',
        })
      );

    const convertRes = await app.fetch(
      new Request(`http://localhost/api/recruitment/invites/${inviteId}/convert`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          job_title: 'Product Designer',
          employment_status: 'probation',
          join_date: '2027-01-05',
          base_salary: 10000000,
        }),
      }),
      env as any
    );
    assert.equal(convertRes.status, 201);
    const { employee_id } = (await convertRes.json()) as any;
    assert.ok(employee_id);

    const fd = new FormData();
    fd.append('file', new File([new Uint8Array([37, 80, 68, 70])], 'Offer_Letter_Sari_Melati.pdf', { type: 'application/pdf' }));

    const uploadRes = await app.fetch(
      new Request(`http://localhost/api/recruitment/hires/${employee_id}/offer-letter`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      }),
      env as any
    );
    assert.equal(uploadRes.status, 201);

    const docs = db._rawDb
      .prepare(`SELECT document_type, file_name, file_key FROM employee_documents WHERE employee_id = ?`)
      .all(employee_id) as any[];
    assert.equal(docs.length, 1);
    assert.equal(docs[0].document_type, 'contract');
    assert.equal(docs[0].file_name, 'Offer_Letter_Sari_Melati.pdf');
    assert.ok(r2Store.has(docs[0].file_key));

    const offerTask = db._rawDb
      .prepare(`SELECT is_completed FROM onboarding_tasks WHERE employee_id = ? AND LOWER(title) LIKE '%offer letter%'`)
      .get(employee_id) as any;
    assert.equal(offerTask.is_completed, 1);
  });

  it('copies candidate offer letter to employee_documents on 1-click hire and cleans up on cancel-hire', async () => {
    const token = await adminTokenPromise;
    const jobId = 'job-test-001';
    const candId = 'cand-test-001';
    db._rawDb
      .prepare(
        `INSERT INTO job_openings (id, title, employment_type, status, created_by) VALUES (?, 'QA Engineer', 'PKWTT', 'open', 'usr-001')`
      )
      .run(jobId);
    db._rawDb
      .prepare(
        `INSERT INTO candidates (id, job_id, full_name, email, stage, offered_salary, offer_letter_key, offer_letter_name)
         VALUES (?, ?, 'Andi Wijaya', 'andi@example.com', 'offer', 9500000, 'recruitment/offers/cand-test-001/Offer_Letter_Andi.pdf', 'Offer_Letter_Andi.pdf')`
      )
      .run(candId, jobId);

    const hireRes = await app.fetch(
      new Request(`http://localhost/api/recruitment/candidates/${candId}/hire`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
      env as any
    );
    assert.equal(hireRes.status, 201);
    const { employee_id } = (await hireRes.json()) as any;

    const docs = db._rawDb
      .prepare(`SELECT document_type, file_name, file_key FROM employee_documents WHERE employee_id = ?`)
      .all(employee_id) as any[];
    assert.equal(docs.length, 1);
    assert.equal(docs[0].document_type, 'contract');
    assert.equal(docs[0].file_name, 'Offer_Letter_Andi.pdf');
    assert.equal(docs[0].file_key, 'recruitment/offers/cand-test-001/Offer_Letter_Andi.pdf');

    const cancelRes = await app.fetch(
      new Request(`http://localhost/api/recruitment/candidates/${candId}/cancel-hire`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }),
      env as any
    );
    assert.equal(cancelRes.status, 200);

    const docsAfter = db._rawDb
      .prepare(`SELECT id FROM employee_documents WHERE employee_id = ?`)
      .all(employee_id) as any[];
    assert.equal(docsAfter.length, 0);
  });

  it('saves, loads, applies, and resets company-wide Offer Letter template', async () => {
    const token = await adminTokenPromise;
    const initialGet = await app.fetch(
      new Request('http://localhost/api/recruitment/offer-letter-template', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env as any
    );
    assert.equal(initialGet.status, 200);
    const initialBody = (await initialGet.json()) as any;
    assert.equal(initialBody.template, null);

    const base = buildDefaultOfferLetter({
      companyName: 'SH Automation Pte Ltd',
      logoUrl: '/api/public/company-document-logo',
      hasCustomDocumentLogo: true,
      agreementNo: 'OFF-001',
      offerDate: '2026-12-11',
      candidateName: 'Template Name',
      icNumber: '-',
      address: '-',
      jobTitle: 'Engineer',
      startDate: '2027-01-01',
      monthlySalary: 8000000,
      workingHours: 'Monday to Friday: 09:00 to 18:00',
      jobScope: ['Maintain PLC systems', 'Site commissioning'],
      extraNotes: 'Annual bonus eligible',
    });
    assert.equal(base.showCompanyNameNextToLogo, false);

    const customized = {
      ...base,
      agreementLabel: 'SH Automation Ref No',
      dateLabel: 'Issued Date',
      signRightLabel: 'For SH Automation Pte Ltd',
    };

    const putRes = await app.fetch(
      new Request('http://localhost/api/recruitment/offer-letter-template', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: customized }),
      }),
      env as any
    );
    assert.equal(putRes.status, 200);

    const getRes = await app.fetch(
      new Request('http://localhost/api/recruitment/offer-letter-template', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env as any
    );
    const getBody = (await getRes.json()) as any;
    assert.equal(getBody.template.agreementLabel, 'SH Automation Ref No');

    const defaults = extractTemplateDefaults(getBody.template);
    assert.equal(defaults.workingHours, 'Monday to Friday: 09:00 to 18:00');
    assert.equal(defaults.extraNotes, 'Annual bonus eligible');

    const applied = applyCandidateToTemplate(getBody.template, {
      companyName: 'SH Automation Pte Ltd',
      logoUrl: '/api/public/company-document-logo',
      hasCustomDocumentLogo: true,
      agreementNo: 'OFF-2612-88',
      offerDate: '2026-12-15',
      candidateName: 'Budi Pratama',
      icNumber: 'S1234567A',
      address: 'Jurong East, Singapore',
      jobTitle: 'Controls Engineer',
      startDate: '2027-02-01',
      monthlySalary: 14000000,
      workingHours: defaults.workingHours,
      jobScope: [],
      extraNotes: defaults.extraNotes,
    });
    assert.equal(applied.agreementLabel, 'SH Automation Ref No');
    assert.equal(applied.dateLabel, 'Issued Date');
    assert.equal(applied.detailLines[0].value, 'Budi Pratama');
    assert.equal(applied.detailLines[4].value, 'Controls Engineer');
    assert.ok(applied.blocks.some((b) => b.id === 'job_scope_bullets' && b.text.includes('Maintain PLC systems')));

    const delRes = await app.fetch(
      new Request('http://localhost/api/recruitment/offer-letter-template', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }),
      env as any
    );
    assert.equal(delRes.status, 200);
  });

  it('supports uploading, serving, and deleting full document logo separately from app icon', async () => {
    const token = await adminTokenPromise;
    const fd = new FormData();
    fd.append('file', new File([new Uint8Array([137, 80, 78, 71])], 'full-logo.png', { type: 'image/png' }));

    const upRes = await app.fetch(
      new Request('http://localhost/api/settings/company/document-logo', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      }),
      env as any
    );
    assert.equal(upRes.status, 200);
    const upBody = (await upRes.json()) as any;
    assert.ok(String(upBody.document_logo_url).startsWith('/api/public/company-document-logo'));

    const pubRes = await app.fetch(new Request('http://localhost/api/public/company'), env as any);
    assert.equal(pubRes.status, 200);
    const pubBody = (await pubRes.json()) as any;
    assert.equal(pubBody.company.document_logo_url, upBody.document_logo_url);

    const imgRes = await app.fetch(new Request('http://localhost/api/public/company-document-logo'), env as any);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('Content-Type'), 'image/png');

    const delRes = await app.fetch(
      new Request('http://localhost/api/settings/company/document-logo', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }),
      env as any
    );
    assert.equal(delRes.status, 200);
    const pubAfter = (await (await app.fetch(new Request('http://localhost/api/public/company'), env as any)).json()) as any;
    assert.equal(pubAfter.company.document_logo_url, null);
  });
});
