import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import {
  extractCvText,
  parseCvText,
  scoreCandidateCv,
  extractSkillsFromText,
  estimateExperienceYears,
} from '../src/services/ats-cv';

test('extractCvText extracts clean text from a DOCX zip archive', async () => {
  const docXml = `<?xml version="1.0" encoding="UTF-8"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        <w:p><w:r><w:t>Budi Santoso</w:t></w:r></w:p>
        <w:p><w:r><w:t>Email: budi.santoso@example.com | +62 812-3456-7890</w:t></w:r></w:p>
        <w:p><w:r><w:t>Experience: 4 tahun pengalaman mengembangkan aplikasi React &amp; TypeScript.</w:t></w:r></w:p>
      </w:body>
    </w:document>`;
  const zipped = zipSync({ 'word/document.xml': strToU8(docXml) });

  const { text, format } = await extractCvText(zipped, 'Budi_CV.docx');
  assert.equal(format, 'docx');
  assert.match(text, /Budi Santoso/);
  assert.match(text, /budi\.santoso@example\.com/);
  assert.match(text, /React & TypeScript/);
});

test('parseCvText extracts bilingual contact, skills, education, and experience years', () => {
  const sampleCv = `
    Siti Rahmawati
    siti.rahma@mail.id | 0812-9988-7766
    linkedin.com/in/sitirahma | github.com/sitirahma

    Summary
    Fullstack engineer with 4+ years of experience building web applications.

    Experience
    Senior Frontend Engineer, PT Teknologi Nusantara (2021 - Present)
    - Built dashboards with React.js, TS, Tailwind CSS, and Postgres.
    - Deployed serverless APIs on Cloudflare Workers with CI/CD.

    Education
    S1 Teknik Informatika - Universitas Indonesia (2015 - 2019)

    Skills
    JavaScript, TypeScript, React, SQL, Docker, English, Bahasa Indonesia
  `;

  const parsed = parseCvText(sampleCv);
  assert.equal(parsed.full_name, 'Siti Rahmawati');
  assert.equal(parsed.email, 'siti.rahma@mail.id');
  assert.equal(parsed.phone, '0812-9988-7766');
  assert.equal(parsed.links.linkedin, 'https://linkedin.com/in/sitirahma');
  assert.equal(parsed.links.github, 'https://github.com/sitirahma');
  assert.equal(parsed.education_level, 'S1');
  assert.ok((parsed.estimated_years || 0) >= 4);
  assert.ok(parsed.skills.includes('React'));
  assert.ok(parsed.skills.includes('TypeScript'));
  assert.ok(parsed.skills.includes('PostgreSQL'));
  assert.ok(parsed.skills.includes('Cloudflare'));
  assert.ok(parsed.languages.includes('English'));
  assert.ok(parsed.languages.includes('Indonesian'));
});

test('scoreCandidateCv scores strong match high and flags missing skills', () => {
  const cv = `
    Andi Wijaya
    andi@dev.id | +62 813-1122-3344
    Summary
    Backend engineer with 3 years of experience in Node.js, TypeScript, PostgreSQL, and REST API.
    Experience
    Backend Developer (2022 - Present)
    - Built Hono and Express services using SQL and Docker.
    Education
    Bachelor of Computer Science (2018 - 2022)
    Skills
    Node.js, TypeScript, SQL, PostgreSQL, Docker, Git
  `;

  const result = scoreCandidateCv(cv, {
    title: 'Backend Engineer',
    required_skills: ['TypeScript', 'Node.js', 'PostgreSQL', 'Kubernetes'],
    preferred_skills: ['Docker', 'Cloudflare'],
    min_experience_years: 2,
  });

  assert.equal(result.status, 'parsed');
  assert.ok(typeof result.score === 'number' && result.score >= 70 && result.score < 95);
  assert.deepEqual(result.breakdown.matched_required, ['TypeScript', 'Node.js', 'PostgreSQL']);
  assert.deepEqual(result.breakdown.missing_required, ['Kubernetes']);
  assert.deepEqual(result.breakdown.matched_preferred, ['Docker']);
  assert.deepEqual(result.breakdown.missing_preferred, ['Cloudflare']);
  assert.equal(result.breakdown.experience_score, 20);
});

test('scoreCandidateCv marks empty/scanned CV as unreadable', () => {
  const result = scoreCandidateCv('Page 1', {
    title: 'Finance Staff',
    required_skills: ['Accounting', 'Microsoft Excel'],
  });
  assert.equal(result.status, 'unreadable');
  assert.equal(result.score, null);
  assert.ok(result.breakdown.warnings.length > 0);
});

test('extractSkillsFromText detects HR and Finance Indonesia skills', () => {
  const req = 'Minimal S1 Akuntansi, menguasai Brevet A/B, PPh 21, BPJS, Microsoft Excel, dan Accurate Online.';
  const skills = extractSkillsFromText(req);
  assert.ok(skills.includes('Accounting'));
  assert.ok(skills.includes('Tax / Brevet'));
  assert.ok(skills.includes('BPJS'));
  assert.ok(skills.includes('Microsoft Excel'));
  assert.ok(skills.includes('Accurate'));
});

test('extractSkillsFromText and estimateExperienceYears handle Finance/Accounting JD accurately', () => {
  const jd = `
    Record daily financial transactions, invoices, and receipts.
    Handle Accounts Payable (AP), Accounts Receivable (AR), and bank reconciliations.
    Prepare monthly financial reports and manage petty cash.
    Assist with tax compliance, billing audits, and expense claims.
    D3/S1 in Accounting, Finance, or related field.
    1+ year of experience in accounting or bookkeeping.
    Proficient in Microsoft Excel and accounting software. High accuracy, integrity, and knowledge of basic tax regulations.
  `;
  const skills = extractSkillsFromText(jd);
  for (const expected of [
    'Microsoft Excel',
    'Accounting',
    'Bookkeeping',
    'Accounts Payable (AP)',
    'Accounts Receivable (AR)',
    'Bank Reconciliation',
    'Financial Reporting',
    'Petty Cash',
    'Invoicing & Billing',
    'Tax / Brevet',
    'Audit',
    'Finance',
    'Expense Claims',
  ]) {
    assert.ok(skills.includes(expected), `Expected skill "${expected}" to be detected; got: ${skills.join(', ')}`);
  }
  assert.equal(estimateExperienceYears(jd), 1);
});

test('estimateExperienceYears detects Indonesian month-year and MM/YYYY ranges', () => {
  assert.ok((estimateExperienceYears('Staff Finance — Januari 2022 - Desember 2024') || 0) >= 2);
  assert.ok((estimateExperienceYears('Admin Accounting (01/2021 - 06/2024)') || 0) >= 3);
  assert.ok((estimateExperienceYears('Accounting Officer, Agt 2023 - Hingga saat ini') || 0) >= 1);
});
