import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole, signJwt } from '../middleware/auth';
import { makeId } from '../utils/id';
import { putFile, getFile } from '../services/storage';
import { sendEmailInBackground } from '../services/smtp';
import { analyzeCandidateResume, estimateExperienceYears, extractSkillsFromText, parseSkillArray } from '../services/ats-cv';

export const recruitmentRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

recruitmentRoutes.use('*', authMiddleware);
recruitmentRoutes.use('*', requireRole(['owner_admin', 'manager']));

// List job openings, candidates, and reference metadata
recruitmentRoutes.get('/', async (c) => {
  const [jobsRes, candidatesRes, deptsRes, branchesRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT j.*, d.name AS department_name, b.name AS branch_name,
              (SELECT COUNT(*) FROM candidates cand WHERE cand.job_id = j.id) AS candidate_count
       FROM job_openings j
       LEFT JOIN departments d ON d.id = j.department_id
       LEFT JOIN branches b ON b.id = j.branch_id
       ORDER BY j.created_at DESC`
    ).all<any>(),
    c.env.DB.prepare(
      `SELECT c.id, c.job_id, c.full_name, c.email, c.phone, c.stage,
              c.resume_key, c.resume_name, c.interview_notes, c.rating,
              c.offered_salary, c.hired_employee_id, c.tracking_code,
              c.interview_at, c.interview_location, c.interviewer_name, c.interview_type,
              c.offer_start_date, c.offer_expires_at, c.offer_notes,
              c.offer_letter_key, c.offer_letter_name, c.offer_agreement_no,
              c.ats_score, c.ats_status, c.ats_breakdown_json, c.cv_parsed_json, c.ats_parsed_at,
              c.created_at, c.updated_at,
              j.title AS job_title
       FROM candidates c
       JOIN job_openings j ON j.id = c.job_id
       ORDER BY c.updated_at DESC`
    ).all<any>(),
    c.env.DB.prepare(`SELECT id, name FROM departments ORDER BY name ASC`).all<any>(),
    c.env.DB.prepare(`SELECT id, name FROM branches ORDER BY name ASC`).all<any>(),
  ]);

  return c.json({
    jobs: jobsRes.results || [],
    candidates: candidatesRes.results || [],
    departments: deptsRes.results || [],
    branches: branchesRes.results || [],
  });
});

// Create job opening
recruitmentRoutes.post('/jobs', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  if (!body) return c.json({ error: 'Body JSON tidak valid.' }, 400);

  const title = String(body.title || '').trim();
  if (!title) return c.json({ error: 'Judul lowongan wajib diisi.' }, 400);

  const id = crypto.randomUUID();
  const requiredSkills = parseSkillArray(body.required_skills);
  const preferredSkills = parseSkillArray(body.preferred_skills);
  const minExpYears = Math.max(0, Math.round(Number(body.min_experience_years || 0) || 0));

  await c.env.DB.prepare(
    `INSERT INTO job_openings (
       id, title, department_id, branch_id, employment_type, headcount,
       work_mode, experience_level, salary_min, salary_max, show_salary,
       description, requirements, closing_date,
       required_skills_json, preferred_skills_json, min_experience_years,
       status, created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
  )
    .bind(
      id,
      title,
      body.department_id ? String(body.department_id) : null,
      body.branch_id ? String(body.branch_id) : null,
      String(body.employment_type || 'PKWTT'),
      Math.max(1, Number(body.headcount || 1) || 1),
      String(body.work_mode || 'onsite'),
      String(body.experience_level || 'mid'),
      Number(body.salary_min || 0) || 0,
      Number(body.salary_max || 0) || 0,
      body.show_salary ? 1 : 0,
      body.description ? String(body.description).trim() : null,
      body.requirements ? String(body.requirements).trim() : null,
      body.closing_date ? String(body.closing_date).trim() : null,
      requiredSkills.length > 0 ? JSON.stringify(requiredSkills) : null,
      preferredSkills.length > 0 ? JSON.stringify(preferredSkills) : null,
      minExpYears,
      user.employeeId || user.userId
    )
    .run();

  return c.json({ id, status: 'open' }, 201);
});

// Suggest skills & minimum experience years from job description / requirements text
recruitmentRoutes.post('/jobs/suggest-skills', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const text = String(body.text || '');
  return c.json({
    skills: extractSkillsFromText(text),
    min_experience_years: estimateExperienceYears(text),
  });
});

// Update job opening
recruitmentRoutes.put('/jobs/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const validStatuses = new Set(['open', 'paused', 'closed']);
  const status = validStatuses.has(String(body.status)) ? String(body.status) : undefined;

  const requiredSkillsJson =
    body.required_skills !== undefined ? JSON.stringify(parseSkillArray(body.required_skills)) : null;
  const preferredSkillsJson =
    body.preferred_skills !== undefined ? JSON.stringify(parseSkillArray(body.preferred_skills)) : null;
  const minExpYears =
    body.min_experience_years !== undefined ? Math.max(0, Math.round(Number(body.min_experience_years) || 0)) : null;

  await c.env.DB.prepare(
    `UPDATE job_openings
     SET title = COALESCE(?, title),
         department_id = COALESCE(?, department_id),
         branch_id = COALESCE(?, branch_id),
         employment_type = COALESCE(?, employment_type),
         headcount = COALESCE(?, headcount),
         work_mode = COALESCE(?, work_mode),
         experience_level = COALESCE(?, experience_level),
         salary_min = COALESCE(?, salary_min),
         salary_max = COALESCE(?, salary_max),
         show_salary = COALESCE(?, show_salary),
         description = COALESCE(?, description),
         requirements = COALESCE(?, requirements),
         closing_date = COALESCE(?, closing_date),
         required_skills_json = COALESCE(?, required_skills_json),
         preferred_skills_json = COALESCE(?, preferred_skills_json),
         min_experience_years = COALESCE(?, min_experience_years),
         status = COALESCE(?, status)
     WHERE id = ?`
  )
    .bind(
      body.title ? String(body.title).trim() : null,
      body.department_id !== undefined ? (body.department_id ? String(body.department_id) : null) : null,
      body.branch_id !== undefined ? (body.branch_id ? String(body.branch_id) : null) : null,
      body.employment_type ? String(body.employment_type) : null,
      body.headcount !== undefined ? Math.max(1, Number(body.headcount) || 1) : null,
      body.work_mode ? String(body.work_mode) : null,
      body.experience_level ? String(body.experience_level) : null,
      body.salary_min !== undefined ? Number(body.salary_min) || 0 : null,
      body.salary_max !== undefined ? Number(body.salary_max) || 0 : null,
      body.show_salary !== undefined ? (body.show_salary ? 1 : 0) : null,
      body.description !== undefined ? String(body.description).trim() : null,
      body.requirements !== undefined ? String(body.requirements).trim() : null,
      body.closing_date !== undefined ? (body.closing_date ? String(body.closing_date).trim() : null) : null,
      requiredSkillsJson,
      preferredSkillsJson,
      minExpYears,
      status ?? null,
      id
    )
    .run();

  return c.json({ updated: true });
});

// Batch re-score all candidates for a job opening
recruitmentRoutes.post('/jobs/:id/rescore', async (c) => {
  const jobId = c.req.param('id');
  const rows = await c.env.DB.prepare(
    `SELECT id, cv_text FROM candidates WHERE job_id = ? AND resume_key IS NOT NULL`
  )
    .bind(jobId)
    .all<any>();

  const candidates = rows.results || [];
  let rescored = 0;
  for (const cand of candidates) {
    const res = await analyzeCandidateResume(c.env, cand.id, {
      reuseText: Boolean(cand.cv_text && String(cand.cv_text).trim().length > 0),
    });
    if (res) rescored++;
  }

  return c.json({ rescored, total: candidates.length });
});

// Delete job opening
recruitmentRoutes.delete('/jobs/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare(`DELETE FROM job_openings WHERE id = ?`).bind(id).run();
  return c.json({ deleted: true });
});

// Add candidate
recruitmentRoutes.post('/candidates', async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body) return c.json({ error: 'Body JSON tidak valid.' }, 400);

  const jobId = String(body.job_id || '').trim();
  const fullName = String(body.full_name || '').trim();
  if (!jobId || !fullName) return c.json({ error: 'Lowongan dan nama kandidat wajib diisi.' }, 400);

  const id = crypto.randomUUID();
  await c.env.DB.prepare(
    `INSERT INTO candidates (id, job_id, full_name, email, phone, stage, interview_notes, rating, offered_salary)
     VALUES (?, ?, ?, ?, ?, 'applied', ?, ?, ?)`
  )
    .bind(
      id,
      jobId,
      fullName,
      body.email ? String(body.email).trim() : null,
      body.phone ? String(body.phone).trim() : null,
      body.interview_notes ? String(body.interview_notes).trim() : null,
      Number(body.rating || 0) || 0,
      Number(body.offered_salary || 0) || 0
    )
    .run();

  return c.json({ id, stage: 'applied' }, 201);
});

// Update candidate stage / notes / interview schedule
recruitmentRoutes.put('/candidates/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const validStages = new Set(['applied', 'screening', 'interview', 'offer', 'hired', 'rejected']);
  const stage = validStages.has(String(body.stage)) ? String(body.stage) : undefined;

  await c.env.DB.prepare(
    `UPDATE candidates
     SET full_name = COALESCE(?, full_name),
         email = COALESCE(?, email),
         phone = COALESCE(?, phone),
         stage = COALESCE(?, stage),
         interview_notes = COALESCE(?, interview_notes),
         rating = COALESCE(?, rating),
         offered_salary = COALESCE(?, offered_salary),
         interview_at = COALESCE(?, interview_at),
         interview_location = COALESCE(?, interview_location),
         interviewer_name = COALESCE(?, interviewer_name),
         interview_type = COALESCE(?, interview_type),
         offer_start_date = COALESCE(?, offer_start_date),
         offer_expires_at = COALESCE(?, offer_expires_at),
         offer_notes = COALESCE(?, offer_notes),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(
      body.full_name ? String(body.full_name).trim() : null,
      body.email !== undefined ? String(body.email).trim() : null,
      body.phone !== undefined ? String(body.phone).trim() : null,
      stage ?? null,
      body.interview_notes !== undefined ? String(body.interview_notes) : null,
      body.rating !== undefined ? Number(body.rating) : null,
      body.offered_salary !== undefined ? Number(body.offered_salary) : null,
      body.interview_at !== undefined ? (body.interview_at ? String(body.interview_at).trim() : null) : null,
      body.interview_location !== undefined ? (body.interview_location ? String(body.interview_location).trim() : null) : null,
      body.interviewer_name !== undefined ? (body.interviewer_name ? String(body.interviewer_name).trim() : null) : null,
      body.interview_type !== undefined ? (body.interview_type ? String(body.interview_type).trim() : null) : null,
      body.offer_start_date !== undefined ? (body.offer_start_date ? String(body.offer_start_date).trim() : null) : null,
      body.offer_expires_at !== undefined ? (body.offer_expires_at ? String(body.offer_expires_at).trim() : null) : null,
      body.offer_notes !== undefined ? (body.offer_notes ? String(body.offer_notes).trim() : null) : null,
      id
    )
    .run();

  let emailQueued = false;
  if (stage === 'interview' && body.interview_at && body.send_interview_email !== false) {
    const cand = await c.env.DB.prepare(
      `SELECT c.full_name, c.email, c.tracking_code, c.interview_at, c.interview_location,
              c.interviewer_name, c.interview_type, j.title AS job_title
       FROM candidates c
       JOIN job_openings j ON j.id = c.job_id
       WHERE c.id = ?`
    )
      .bind(id)
      .first<any>();

    if (cand?.email) {
      const comp = await c.env.DB.prepare(`SELECT name FROM companies LIMIT 1`).first<any>();
      const companyName = String(comp?.name || 'Recruitment Team').trim();
      const esc = (v: string) =>
        String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const formattedWhen = String(cand.interview_at).replace('T', ' ');
      const fmtType = cand.interview_type === 'onsite' ? 'On-site (Kantor)' : 'Online / Video Call';
      const origin = new URL(c.req.url).origin || c.env.APP_URL;
      const careersUrl = `${origin}/careers`;

      sendEmailInBackground(c, c.env, {
        to: cand.email,
        subject: `[${companyName}] Undangan Interview: ${cand.job_title}`,
        type: 'general',
        text: `Halo ${cand.full_name},\n\nSelamat! Anda dijadwalkan untuk mengikuti tahap Interview untuk posisi ${cand.job_title} di ${companyName}.\n\nJadwal: ${formattedWhen}\nFormat: ${fmtType}\nLokasi/Link: ${cand.interview_location || '-'}\nInterviewer: ${cand.interviewer_name || '-'}\n\nPantau status lamaran Anda di: ${careersUrl}`,
        html: `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
          <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
            <div style="background:#0f172a;padding:20px 28px;color:#fff;">
              <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#93c5fd;">${esc(companyName)} · Interview Invitation</div>
              <div style="margin-top:4px;font-size:18px;font-weight:800;">${esc(cand.job_title)}</div>
            </div>
            <div style="padding:28px;font-size:14px;line-height:1.6;color:#334155;">
              <p style="margin:0 0 12px;">Halo <strong>${esc(cand.full_name)}</strong>,</p>
              <p style="margin:0 0 16px;">Selamat! Anda diundang ke tahap <strong>Interview</strong> untuk posisi <strong>${esc(cand.job_title)}</strong> di <strong>${esc(companyName)}</strong>.</p>
              <div style="margin:18px 0;padding:16px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;font-size:13px;">
                <div><strong>Jadwal / Date &amp; Time:</strong> ${esc(formattedWhen)}</div>
                <div style="margin-top:6px;"><strong>Format:</strong> ${esc(fmtType)}</div>
                <div style="margin-top:6px;"><strong>Lokasi / Link:</strong> ${esc(cand.interview_location || '-')}</div>
                <div style="margin-top:6px;"><strong>Interviewer:</strong> ${esc(cand.interviewer_name || '-')}</div>
              </div>
              <div style="margin:22px 0;text-align:center;">
                <a href="${esc(careersUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#2563eb;color:#fff;font-size:14px;font-weight:700;text-decoration:none;">Pantau Status Lamaran / Track Status</a>
              </div>
              <p style="margin:0;font-size:12px;color:#64748b;">Hello ${esc(cand.full_name)}, you are invited to an interview for ${esc(cand.job_title)} at ${esc(companyName)} on ${esc(formattedWhen)}.</p>
            </div>
          </div>
        </body></html>`,
      });
      emailQueued = true;
    }
  } else if (stage === 'offer' && body.send_offer_email === true) {
    const cand = await c.env.DB.prepare(
      `SELECT c.id, c.full_name, c.email, c.offered_salary, c.offer_start_date, c.offer_expires_at,
              c.offer_notes, c.offer_letter_key, c.offer_agreement_no, j.title AS job_title
       FROM candidates c
       JOIN job_openings j ON j.id = c.job_id
       WHERE c.id = ?`
    )
      .bind(id)
      .first<any>();

    if (cand?.email) {
      const comp = await c.env.DB.prepare(`SELECT name FROM companies LIMIT 1`).first<any>();
      const companyName = String(comp?.name || 'Recruitment Team').trim();
      const esc = (v: string) =>
        String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const salaryText =
        Number(cand.offered_salary || 0) > 0
          ? `Rp ${Number(cand.offered_salary).toLocaleString('id-ID')} / bulan`
          : 'Sesuai kesepakatan / As discussed';
      const origin = new URL(c.req.url).origin || c.env.APP_URL;
      const careersUrl = `${origin}/careers`;

      let offerLetterUrl = '';
      if (cand.offer_letter_key) {
        const letterToken = await signJwt(
          { userId: `offer:${cand.id}`, email: cand.email, name: 'offer', role: 'employee', tenantId: 'default' },
          c.env.JWT_SECRET,
          30 * 86400
        );
        offerLetterUrl = `${origin}/api/public/careers/offer-letter?token=${encodeURIComponent(letterToken)}`;
      }

      sendEmailInBackground(c, c.env, {
        to: cand.email,
        subject: `[${companyName}] Penawaran Kerja (Offer Letter): ${cand.job_title}`,
        type: 'general',
        text: `Halo ${cand.full_name},\n\nSelamat! Kami menyampaikan Penawaran Kerja (Offer Letter) untuk posisi ${cand.job_title} di ${companyName}.\n\nGaji Ditawarkan: ${salaryText}\nTanggal Mulai: ${cand.offer_start_date || '-'}\nBerlaku Hingga: ${cand.offer_expires_at || '-'}\n${offerLetterUrl ? `\nUnduh Surat Penawaran Resmi (PDF): ${offerLetterUrl}\n` : ''}\nPantau status lamaran Anda di: ${careersUrl}`,
        html: `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
          <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
            <div style="background:#0f172a;padding:20px 28px;color:#fff;">
              <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#c4b5fd;">${esc(companyName)} · Official Offer Letter</div>
              <div style="margin-top:4px;font-size:18px;font-weight:800;">${esc(cand.job_title)}</div>
            </div>
            <div style="padding:28px;font-size:14px;line-height:1.6;color:#334155;">
              <p style="margin:0 0 12px;">Halo <strong>${esc(cand.full_name)}</strong>,</p>
              <p style="margin:0 0 16px;">Selamat! Kami dengan senang hati menyampaikan <strong>Surat Penawaran Kerja (Offer Letter)</strong> untuk posisi <strong>${esc(cand.job_title)}</strong> di <strong>${esc(companyName)}</strong>.</p>
              <div style="margin:18px 0;padding:16px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;font-size:13px;">
                ${cand.offer_agreement_no ? `<div style="margin-bottom:6px;"><strong>No. Perjanjian / Agreement No:</strong> ${esc(cand.offer_agreement_no)}</div>` : ''}
                <div><strong>Kompensasi / Offered Salary:</strong> ${esc(salaryText)}</div>
                <div style="margin-top:6px;"><strong>Tanggal Mulai / Start Date:</strong> ${esc(cand.offer_start_date || '-')}</div>
                <div style="margin-top:6px;"><strong>Berlaku Hingga / Valid Until:</strong> ${esc(cand.offer_expires_at || '-')}</div>
                ${cand.offer_notes ? `<div style="margin-top:6px;"><strong>Catatan / Benefits:</strong> ${esc(cand.offer_notes)}</div>` : ''}
              </div>
              <div style="margin:22px 0;text-align:center;">
                ${
                  offerLetterUrl
                    ? `<a href="${esc(offerLetterUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#7c3aed;color:#fff;font-size:14px;font-weight:700;text-decoration:none;margin:4px;">Unduh Offer Letter (PDF)</a>`
                    : ''
                }
                <a href="${esc(careersUrl)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#0f172a;color:#fff;font-size:13px;font-weight:700;text-decoration:none;margin:4px;">Pantau Status Lamaran</a>
              </div>
              <p style="margin:0;font-size:12px;color:#64748b;">Congratulations ${esc(cand.full_name)}! Please review the attached Offer Letter PDF and reply to this email to confirm your acceptance.</p>
            </div>
          </div>
        </body></html>`,
      });
      emailQueued = true;
    }
  }

  return c.json({ updated: true, email_queued: emailQueued });
});

// Delete candidate
recruitmentRoutes.delete('/candidates/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare(`DELETE FROM candidates WHERE id = ?`).bind(id).run();
  return c.json({ deleted: true });
});

// 1-Click Hire: converts candidate to an active employee + seeds onboarding tasks
recruitmentRoutes.post('/candidates/:id/hire', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));

  const cand = await c.env.DB.prepare(
    `SELECT c.*, j.title AS job_title, j.department_id, j.branch_id, j.employment_type
     FROM candidates c
     JOIN job_openings j ON j.id = c.job_id
     WHERE c.id = ?`
  )
    .bind(id)
    .first<any>();
  if (!cand) return c.json({ error: 'Kandidat tidak ditemukan.' }, 404);
  if (cand.hired_employee_id) return c.json({ error: 'Kandidat sudah dikonversi menjadi karyawan.' }, 400);

  const [company, deptFallback, branchFallback] = await Promise.all([
    c.env.DB.prepare(`SELECT id FROM companies WHERE tenant_id = 'default' LIMIT 1`).first<any>(),
    c.env.DB.prepare(`SELECT id FROM departments LIMIT 1`).first<any>(),
    c.env.DB.prepare(`SELECT id FROM branches LIMIT 1`).first<any>(),
  ]);

  const empId = makeId('emp');
  const nik = String(body.nik || `EMP-${Date.now().toString().slice(-6)}`).trim();
  const joinDate = String(body.join_date || new Date().toISOString().slice(0, 10));
  const salary = Number(body.base_salary ?? cand.offered_salary ?? 0) || 0;

  const onboardingDefaults = [
    { title: 'Collect KTP, NPWP, BPJS & Bank Account details', role: 'HR' },
    { title: 'Provision company email & openHR login', role: 'IT' },
    { title: 'Assign laptop / access card in Assets', role: 'IT' },
    { title: 'Team orientation & probation KPI setup', role: 'Manager' },
  ];

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO employees (
        id, tenant_id, company_id, branch_id, department_id, nik, full_name,
        ktp_number, date_of_birth, place_of_birth, gender, religion, marital_status,
        ptkp_status, address, phone, personal_email,
        employment_status, lifecycle_status, join_date, job_title, base_salary
      ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, '1995-01-01', 'Jakarta', 'male', 'Other', 'single', 'TK/0', '-', ?, ?, ?, 'probation', ?, ?, ?)`
    ).bind(
      empId,
      company?.id || 'comp-001',
      cand.branch_id || branchFallback?.id || 'br-001',
      cand.department_id || deptFallback?.id || 'dept-001',
      nik,
      cand.full_name,
      String(body.ktp_number || `000000${Date.now().toString().slice(-10)}`),
      cand.phone || '-',
      cand.email || `${nik.toLowerCase()}@openhr.local`,
      cand.employment_type || 'PKWTT',
      joinDate,
      cand.job_title,
      salary
    ),
    c.env.DB.prepare(
      `UPDATE candidates SET stage = 'hired', hired_employee_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).bind(empId, id),
    ...onboardingDefaults.map((t) =>
      c.env.DB.prepare(
        `INSERT INTO onboarding_tasks (id, employee_id, title, owner_role) VALUES (?, ?, ?, ?)`
      ).bind(makeId('onb'), empId, t.title, t.role)
    ),
    ...(cand.offer_letter_key
      ? [
          c.env.DB.prepare(
            `INSERT INTO employee_documents (id, tenant_id, employee_id, document_type, file_name, file_key, file_size, mime_type)
             VALUES (?, 'default', ?, 'contract', ?, ?, 0, 'application/pdf')`
          ).bind(makeId('doc'), empId, cand.offer_letter_name || 'Offer_Letter.pdf', cand.offer_letter_key),
        ]
      : []),
  ]);

  return c.json({ employee_id: empId, nik, stage: 'hired' }, 201);
});

// Cancel Hire: reverts an accidental hire if the employee has no attendance/payroll history yet
recruitmentRoutes.post('/candidates/:id/cancel-hire', async (c) => {
  const id = c.req.param('id');
  const cand = await c.env.DB.prepare(`SELECT * FROM candidates WHERE id = ?`).bind(id).first<any>();
  if (!cand) return c.json({ error: 'Kandidat tidak ditemukan.' }, 404);
  if (cand.stage !== 'hired' || !cand.hired_employee_id) {
    return c.json({ error: 'Kandidat ini belum berstatus hired.' }, 400);
  }

  const empId = cand.hired_employee_id;
  const [attCount, payCount] = await Promise.all([
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM attendance WHERE employee_id = ?`).bind(empId).first<any>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM payroll_items WHERE employee_id = ?`).bind(empId).first<any>(),
  ]);

  if ((attCount?.cnt || 0) > 0 || (payCount?.cnt || 0) > 0) {
    return c.json(
      { error: 'Karyawan sudah memiliki data absensi/payroll. Gunakan modul Offboarding untuk menonaktifkan karyawan.' },
      400
    );
  }

  await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM onboarding_tasks WHERE employee_id = ?`).bind(empId),
    c.env.DB.prepare(`DELETE FROM employee_documents WHERE employee_id = ?`).bind(empId),
    c.env.DB.prepare(`DELETE FROM employees WHERE id = ?`).bind(empId),
    c.env.DB.prepare(
      `UPDATE candidates SET stage = 'offer', hired_employee_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).bind(id),
  ]);

  return c.json({ stage: 'offer', cancelled: true });
});

// Onboarding checklist for an employee
recruitmentRoutes.get('/onboarding/:employeeId', async (c) => {
  const employeeId = c.req.param('employeeId');
  const rows = await c.env.DB.prepare(
    `SELECT * FROM onboarding_tasks WHERE employee_id = ? ORDER BY created_at ASC`
  )
    .bind(employeeId)
    .all<any>();
  return c.json({ tasks: rows.results || [] });
});

recruitmentRoutes.post('/onboarding/:taskId/toggle', async (c) => {
  const taskId = c.req.param('taskId');
  const row = await c.env.DB.prepare(`SELECT * FROM onboarding_tasks WHERE id = ?`).bind(taskId).first<any>();
  if (!row) return c.json({ error: 'Checklist tidak ditemukan.' }, 404);
  const next = row.is_completed ? 0 : 1;
  await c.env.DB.prepare(
    `UPDATE onboarding_tasks SET is_completed = ?, completed_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id = ?`
  )
    .bind(next, next, taskId)
    .run();
  return c.json({ is_completed: next });
});

// Upload candidate CV / Resume to R2
recruitmentRoutes.post('/candidates/:id/resume', async (c) => {
  const id = c.req.param('id');
  const cand = await c.env.DB.prepare(`SELECT id FROM candidates WHERE id = ?`).bind(id).first<any>();
  if (!cand) return c.json({ error: 'Kandidat tidak ditemukan.' }, 404);

  const body = await c.req.parseBody();
  const file = body.file;
  if (!(file instanceof File)) {
    return c.json({ error: 'File CV wajib diunggah.' }, 400);
  }

  const key = `recruitment/resumes/${id}/${Date.now()}-${file.name}`;
  const data = await file.arrayBuffer();
  await putFile(c.env, {
    key,
    data,
    contentType: file.type || 'application/octet-stream',
  });

  await c.env.DB.prepare(
    `UPDATE candidates SET resume_key = ?, resume_name = ?, ats_status = 'pending', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
  )
    .bind(key, file.name, id)
    .run();

  const ats = await analyzeCandidateResume(c.env, id, {
    rawBuffer: data,
    filename: file.name,
    contentType: file.type || 'application/octet-stream',
  });

  return c.json({
    resume_key: key,
    resume_name: file.name,
    ats_score: ats?.score ?? null,
    ats_status: ats?.status ?? 'failed',
    ats_breakdown: ats?.breakdown ?? null,
    cv_parsed: ats?.parsed ?? null,
  });
});

// Get full ATS CV analysis + extracted text for a candidate
recruitmentRoutes.get('/candidates/:id/ats', async (c) => {
  const id = c.req.param('id');
  const cand = await c.env.DB.prepare(
    `SELECT c.id, c.full_name, c.email, c.phone, c.stage, c.resume_key, c.resume_name,
            c.cv_text, c.cv_parsed_json, c.ats_score, c.ats_breakdown_json, c.ats_status, c.ats_parsed_at,
            j.id AS job_id, j.title AS job_title, j.required_skills_json, j.preferred_skills_json, j.min_experience_years
     FROM candidates c
     JOIN job_openings j ON j.id = c.job_id
     WHERE c.id = ?`
  )
    .bind(id)
    .first<any>();

  if (!cand) return c.json({ error: 'Kandidat tidak ditemukan.' }, 404);

  const safeJson = (raw: string | null) => {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  return c.json({
    candidate_id: cand.id,
    full_name: cand.full_name,
    email: cand.email,
    phone: cand.phone,
    stage: cand.stage,
    job_id: cand.job_id,
    job_title: cand.job_title,
    has_resume: Boolean(cand.resume_key),
    resume_name: cand.resume_name,
    ats_score: cand.ats_score,
    ats_status: cand.ats_status || (cand.resume_key ? 'pending' : 'none'),
    ats_parsed_at: cand.ats_parsed_at,
    cv_text: cand.cv_text || '',
    cv_parsed: safeJson(cand.cv_parsed_json),
    ats_breakdown: safeJson(cand.ats_breakdown_json),
  });
});

// Trigger or re-run ATS CV parsing & scoring for one candidate
recruitmentRoutes.post('/candidates/:id/parse-cv', async (c) => {
  const id = c.req.param('id');
  const cand = await c.env.DB.prepare(`SELECT id, resume_key FROM candidates WHERE id = ?`).bind(id).first<any>();
  if (!cand) return c.json({ error: 'Kandidat tidak ditemukan.' }, 404);
  if (!cand.resume_key) return c.json({ error: 'Kandidat belum memiliki file CV.' }, 400);

  const ats = await analyzeCandidateResume(c.env, id, { reuseText: false });
  if (!ats) return c.json({ error: 'Gagal menganalisis CV kandidat.' }, 500);

  return c.json({
    candidate_id: id,
    ats_score: ats.score,
    ats_status: ats.status,
    cv_text: ats.cv_text,
    cv_parsed: ats.parsed,
    ats_breakdown: ats.breakdown,
  });
});

// Download candidate CV / Resume
recruitmentRoutes.get('/candidates/:id/resume', async (c) => {
  const id = c.req.param('id');
  const cand = await c.env.DB.prepare(`SELECT resume_key, resume_name FROM candidates WHERE id = ?`).bind(id).first<any>();
  if (!cand || !cand.resume_key) return c.json({ error: 'CV tidak ditemukan.' }, 404);

  const file = await getFile(c.env, cand.resume_key);
  if (!file) return c.json({ error: 'File CV tidak ditemukan di penyimpanan.' }, 404);

  const safeName = String(cand.resume_name || 'resume.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const isPdf = file.contentType === 'application/pdf' || /\.pdf$/i.test(safeName);

  return new Response(file.data as any, {
    headers: {
      'Content-Type': file.contentType || 'application/octet-stream',
      'Content-Disposition': `${isPdf ? 'inline' : 'attachment'}; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox',
    },
  });
});

// Upload candidate Offer Letter PDF to R2
recruitmentRoutes.post('/candidates/:id/offer-letter', async (c) => {
  const id = c.req.param('id');
  const cand = await c.env.DB.prepare(`SELECT id FROM candidates WHERE id = ?`).bind(id).first<any>();
  if (!cand) return c.json({ error: 'Kandidat tidak ditemukan.' }, 404);

  const body = await c.req.parseBody();
  const file = body.file;
  if (!(file instanceof File)) {
    return c.json({ error: 'File Offer Letter PDF wajib diunggah.' }, 400);
  }
  const agreementNo = body.agreement_no ? String(body.agreement_no).trim() : null;
  const safeName = String(file.name || 'Offer_Letter.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const key = `recruitment/offers/${id}/${Date.now()}-${safeName}`;
  const data = await file.arrayBuffer();
  await putFile(c.env, {
    key,
    data,
    contentType: file.type || 'application/pdf',
  });

  await c.env.DB.prepare(
    `UPDATE candidates
     SET offer_letter_key = ?,
         offer_letter_name = ?,
         offer_agreement_no = COALESCE(?, offer_agreement_no),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(key, safeName, agreementNo, id)
    .run();

  return c.json({ offer_letter_key: key, offer_letter_name: safeName });
});

// Download candidate Offer Letter PDF (HR)
recruitmentRoutes.get('/candidates/:id/offer-letter', async (c) => {
  const id = c.req.param('id');
  const cand = await c.env.DB.prepare(`SELECT offer_letter_key, offer_letter_name FROM candidates WHERE id = ?`).bind(id).first<any>();
  if (!cand || !cand.offer_letter_key) return c.json({ error: 'Offer Letter tidak ditemukan.' }, 404);

  const file = await getFile(c.env, cand.offer_letter_key);
  if (!file) return c.json({ error: 'File Offer Letter tidak ditemukan.' }, 404);

  const safeName = String(cand.offer_letter_name || 'Offer_Letter.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  return new Response(file.data as any, {
    headers: {
      'Content-Type': file.contentType || 'application/pdf',
      'Content-Disposition': `inline; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox',
    },
  });
});

// List all employees with onboarding tasks (Onboarding Tracker)
recruitmentRoutes.get('/onboarding', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT t.*, e.full_name AS employee_name, e.nik, e.job_title, e.join_date
     FROM onboarding_tasks t
     JOIN employees e ON e.id = t.employee_id
     ORDER BY e.join_date DESC, t.created_at ASC`
  ).all<any>();

  const byEmp = new Map<string, any>();
  for (const row of rows.results || []) {
    if (!byEmp.has(row.employee_id)) {
      byEmp.set(row.employee_id, {
        employee_id: row.employee_id,
        employee_name: row.employee_name,
        nik: row.nik,
        job_title: row.job_title,
        join_date: row.join_date,
        tasks: [],
      });
    }
    byEmp.get(row.employee_id).tasks.push({
      id: row.id,
      title: row.title,
      owner_role: row.owner_role,
      is_completed: row.is_completed,
      completed_at: row.completed_at,
    });
  }

  return c.json({ hires: Array.from(byEmp.values()) });
});


// ──────────────────────────────────────────────────────────────────────────────
// New-hire data forms (public link with unique key) — direct hires / pre-contract details
// ──────────────────────────────────────────────────────────────────────────────

function newInviteToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function inviteLink(c: any, token: string): string {
  return `${new URL(c.req.url).origin}/onboarding/${token}`;
}

function inviteEscape(v: string): string {
  return String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function sendInviteEmail(c: any, invite: { full_name: string; email: string; job_title?: string | null; expires_at: string }, link: string) {
  const comp = await c.env.DB.prepare(`SELECT name FROM companies LIMIT 1`).first();
  const companyName = String(comp?.name || 'HR Team').trim();
  const esc = inviteEscape;
  sendEmailInBackground(c, c.env, {
    to: invite.email,
    subject: `[${companyName}] Lengkapi data karyawan Anda (Complete your details)`,
    type: 'general',
    text: `Halo ${invite.full_name},\n\nSelamat bergabung di ${companyName}${invite.job_title ? ` sebagai ${invite.job_title}` : ''}! Mohon lengkapi data diri Anda melalui tautan berikut:\n${link}\n\nTautan berlaku hingga ${invite.expires_at}.\n\n---\nHello ${invite.full_name},\n\nWelcome to ${companyName}! Please complete your personal details using the link above. It is valid until ${invite.expires_at}.`,
    html: `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
      <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
        <div style="background:#0f172a;padding:20px 28px;color:#fff;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#93c5fd;">${esc(companyName)} · Onboarding</div>
          <div style="margin-top:4px;font-size:18px;font-weight:800;">Lengkapi Data Karyawan</div>
        </div>
        <div style="padding:28px;font-size:14px;line-height:1.6;color:#334155;">
          <p style="margin:0 0 12px;">Halo <strong>${esc(invite.full_name)}</strong>,</p>
          <p style="margin:0 0 16px;">Selamat bergabung di <strong>${esc(companyName)}</strong>${invite.job_title ? ` sebagai <strong>${esc(invite.job_title)}</strong>` : ''}! Mohon lengkapi data diri dan unggah dokumen Anda (KTP/paspor, NPWP, rekening bank, kontak darurat).</p>
          <div style="margin:24px 0;text-align:center;">
            <a href="${esc(link)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#2563eb;color:#fff;font-size:14px;font-weight:700;text-decoration:none;">Isi Data Saya</a>
          </div>
          <p style="margin:0 0 16px;font-size:12px;color:#64748b;">Tautan ini bersifat pribadi dan berlaku hingga ${esc(invite.expires_at)}. Jangan dibagikan ke orang lain.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
          <p style="margin:0;font-size:13px;color:#475569;">Welcome aboard! Please use the button above to complete your personal details and upload your documents. This private link is valid until ${esc(invite.expires_at)}.</p>
        </div>
      </div>
    </body></html>`,
  });
}

function parseInviteRow(row: any) {
  let data: any = null;
  let review_draft: any = null;
  try {
    data = row.data_json ? JSON.parse(row.data_json) : null;
  } catch {
    data = null;
  }
  try {
    review_draft = row.review_draft_json ? JSON.parse(row.review_draft_json) : null;
  } catch {
    review_draft = null;
  }
  const { data_json: _omit, review_draft_json: _omitDraft, ...rest } = row;
  return { ...rest, data, review_draft };
}

// List invites with submitted data + uploaded files + latest simple sign request
recruitmentRoutes.get('/invites', async (c) => {
  const [invRes, fileRes, signRes] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM onboarding_invites ORDER BY created_at DESC LIMIT 200`).all<any>(),
    c.env.DB.prepare(
      `SELECT id, invite_id, doc_type, file_name, file_size FROM onboarding_invite_files ORDER BY uploaded_at ASC`
    ).all<any>(),
    c.env.DB.prepare(
      `SELECT id, token, company_token, invite_id, title, status,
              signer_name, signer_email, signed_by_name, signed_at,
              company_signer_name, company_signer_title, company_signer_email,
              company_signed_by_name, company_signed_at,
              expires_at, created_at
       FROM simple_sign_requests
       WHERE invite_id IS NOT NULL AND status != 'cancelled'
       ORDER BY created_at DESC`
    )
      .all<any>()
      .catch(() => ({ results: [] })),
  ]);
  const filesByInvite = new Map<string, any[]>();
  for (const f of fileRes.results || []) {
    if (!filesByInvite.has(f.invite_id)) filesByInvite.set(f.invite_id, []);
    filesByInvite.get(f.invite_id)!.push(f);
  }
  const signByInvite = new Map<string, any>();
  const origin = new URL(c.req.url).origin;
  for (const s of signRes.results || []) {
    if (!signByInvite.has(s.invite_id)) {
      signByInvite.set(s.invite_id, {
        id: s.id,
        token: s.token,
        company_token: s.company_token || null,
        title: s.title,
        status: s.status,
        signer_name: s.signer_name,
        signer_email: s.signer_email,
        signed_by_name: s.signed_by_name,
        signed_at: s.signed_at,
        company_signer_name: s.company_signer_name || null,
        company_signer_title: s.company_signer_title || null,
        company_signer_email: s.company_signer_email || null,
        company_signed_by_name: s.company_signed_by_name || null,
        company_signed_at: s.company_signed_at || null,
        expires_at: s.expires_at,
        link: `${origin}/sign/${s.token}`,
        company_link: s.company_token ? `${origin}/sign/${s.company_token}` : null,
      });
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  const invites = (invRes.results || []).map((row) => {
    const parsed: any = parseInviteRow(row);
    parsed.files = filesByInvite.get(row.id) || [];
    parsed.sign_request = signByInvite.get(row.id) || null;
    parsed.link = inviteLink(c, row.token);
    parsed.expired = row.status !== 'converted' && row.status !== 'cancelled' && row.expires_at < today;
    return parsed;
  });
  return c.json({ invites });
});

// Create an invite (and optionally email the link)
recruitmentRoutes.post('/invites', async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body) return c.json({ error: 'Body JSON tidak valid.' }, 400);

  const fullName = String(body.full_name || '').trim();
  if (!fullName) return c.json({ error: 'Nama wajib diisi.' }, 400);
  const email = body.email ? String(body.email).trim() : '';
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return c.json({ error: 'Email tidak valid.' }, 400);
  const days = Math.min(Math.max(Number(body.expires_days || 14) || 14, 1), 60);
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

  const id = makeId('inv');
  const token = newInviteToken();
  const user = c.get('user') as any;
  await c.env.DB.prepare(
    `INSERT INTO onboarding_invites (id, token, full_name, email, phone, job_title, expires_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      token,
      fullName,
      email || null,
      body.phone ? String(body.phone).trim() : null,
      body.job_title ? String(body.job_title).trim() : null,
      expiresAt,
      user?.employeeId || user?.userId || null
    )
    .run();

  const link = inviteLink(c, token);
  let emailQueued = false;
  if (email && body.send_email !== false) {
    await sendInviteEmail(
      c,
      { full_name: fullName, email, job_title: body.job_title ? String(body.job_title).trim() : null, expires_at: expiresAt },
      link
    );
    emailQueued = true;
  }
  return c.json({ id, link, expires_at: expiresAt, email_queued: emailQueued }, 201);
});

// Save HR review draft (employment details + customized offer letter) for a specific invite
recruitmentRoutes.put('/invites/:id/draft', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') return c.json({ error: 'Body JSON tidak valid.' }, 400);

  const invite = await c.env.DB.prepare(`SELECT id, status FROM onboarding_invites WHERE id = ?`).bind(id).first<any>();
  if (!invite) return c.json({ error: 'Formulir tidak ditemukan.' }, 404);
  if (invite.status === 'converted' || invite.status === 'cancelled') {
    return c.json({ error: 'Formulir ini sudah tidak dapat diubah.' }, 400);
  }

  const draft = body.draft && typeof body.draft === 'object' ? body.draft : body;
  const serialized = JSON.stringify(draft);
  if (serialized.length > 100_000) {
    return c.json({ error: 'Ukuran draf terlalu besar.' }, 400);
  }
  const jobTitle = typeof draft.job_title === 'string' && draft.job_title.trim() ? draft.job_title.trim() : null;

  const runUpdate = () =>
    c.env.DB.prepare(
      `UPDATE onboarding_invites
       SET review_draft_json = ?,
           job_title = COALESCE(?, job_title),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
      .bind(serialized, jobTitle, id)
      .run();

  try {
    await runUpdate();
  } catch (err: any) {
    if (String(err?.message || '').includes('no such column')) {
      await c.env.DB.prepare(`ALTER TABLE onboarding_invites ADD COLUMN review_draft_json TEXT`).run().catch(() => {});
      await runUpdate();
    } else {
      throw err;
    }
  }

  return c.json({ saved: true, review_draft: draft });
});

// Resend the invite email (and extend validity)
recruitmentRoutes.post('/invites/:id/resend', async (c) => {
  const invite = await c.env.DB.prepare(`SELECT * FROM onboarding_invites WHERE id = ?`).bind(c.req.param('id')).first<any>();
  if (!invite) return c.json({ error: 'Formulir tidak ditemukan.' }, 404);
  if (invite.status === 'converted' || invite.status === 'cancelled') {
    return c.json({ error: 'Formulir ini sudah tidak aktif.' }, 400);
  }
  if (!invite.email) return c.json({ error: 'Tidak ada alamat email pada formulir ini.' }, 400);
  const expiresAt = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  await c.env.DB.prepare(`UPDATE onboarding_invites SET expires_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .bind(expiresAt, invite.id)
    .run();
  await sendInviteEmail(c, { ...invite, expires_at: expiresAt }, inviteLink(c, invite.token));
  return c.json({ email_queued: true, expires_at: expiresAt });
});

// Cancel an invite (link stops working)
recruitmentRoutes.delete('/invites/:id', async (c) => {
  const invite = await c.env.DB.prepare(`SELECT id, status FROM onboarding_invites WHERE id = ?`).bind(c.req.param('id')).first<any>();
  if (!invite) return c.json({ error: 'Formulir tidak ditemukan.' }, 404);
  if (invite.status === 'converted') return c.json({ error: 'Formulir sudah dikonversi menjadi karyawan.' }, 400);
  await c.env.DB.prepare(`UPDATE onboarding_invites SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .bind(invite.id)
    .run();
  return c.json({ cancelled: true });
});

// Download an uploaded document (HR)
recruitmentRoutes.get('/invites/:id/files/:fileId', async (c) => {
  const row = await c.env.DB.prepare(`SELECT * FROM onboarding_invite_files WHERE id = ? AND invite_id = ?`)
    .bind(c.req.param('fileId'), c.req.param('id'))
    .first<any>();
  if (!row) return c.json({ error: 'Dokumen tidak ditemukan.' }, 404);
  const file = await getFile(c.env, row.file_key);
  if (!file) return c.json({ error: 'File tidak ditemukan.' }, 404);
  const safeName = String(row.file_name || 'document').replace(/[^a-zA-Z0-9._-]/g, '_');
  return new Response(file.data as any, {
    headers: {
      'Content-Type': row.mime_type || file.contentType || 'application/octet-stream',
      'Content-Disposition': `inline; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox',
    },
  });
});

// Convert a submitted invite into an employee (direct hire) + seed onboarding checklist
recruitmentRoutes.post('/invites/:id/convert', async (c) => {
  const body = await c.req.json().catch(() => ({} as any));
  const invite = await c.env.DB.prepare(`SELECT * FROM onboarding_invites WHERE id = ?`).bind(c.req.param('id')).first<any>();
  if (!invite) return c.json({ error: 'Formulir tidak ditemukan.' }, 404);
  if (invite.status === 'converted') return c.json({ error: 'Sudah dikonversi menjadi karyawan.' }, 400);
  if (invite.status !== 'submitted' || !invite.data_json) {
    return c.json({ error: 'Karyawan baru belum mengisi formulir.' }, 400);
  }

  let d: Record<string, any> = {};
  try {
    d = JSON.parse(invite.data_json);
  } catch {
    return c.json({ error: 'Data formulir rusak.' }, 400);
  }

  const jobTitle = String(body.job_title || invite.job_title || '').trim();
  if (!jobTitle) return c.json({ error: 'Posisi / jabatan wajib diisi.' }, 400);
  const employmentStatus = String(body.employment_status || 'probation');
  if (!['PKWTT', 'PKWT', 'probation', 'intern'].includes(employmentStatus)) {
    return c.json({ error: 'Status kepegawaian tidak valid.' }, 400);
  }
  const joinDate = String(body.join_date || new Date().toISOString().slice(0, 10));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(joinDate)) return c.json({ error: 'Tanggal bergabung tidak valid.' }, 400);
  const salary = Math.max(Number(body.base_salary || 0) || 0, 0);

  const [company, deptFallback, branchFallback] = await Promise.all([
    c.env.DB.prepare(`SELECT id FROM companies WHERE tenant_id = 'default' LIMIT 1`).first<any>(),
    c.env.DB.prepare(`SELECT id FROM departments LIMIT 1`).first<any>(),
    c.env.DB.prepare(`SELECT id FROM branches LIMIT 1`).first<any>(),
  ]);

  const nik = String(body.nik || `EMP-${Date.now().toString().slice(-6)}`).trim();
  const nikTaken = await c.env.DB.prepare(`SELECT id FROM employees WHERE nik = ?`).bind(nik).first();
  if (nikTaken) return c.json({ error: 'NIK sudah digunakan karyawan lain.' }, 400);

  const isForeign = Boolean(d.nationality && !/^(indonesia|indonesian|wni|id)$/i.test(String(d.nationality)));
  const married = d.marital_status === 'married';
  const dependents = Math.min(Math.max(parseInt(d.dependents || '0', 10) || 0, 0), 3);
  const ptkp = `${married ? 'K' : 'TK'}/${dependents}`;
  const identityNumber = String(d.ktp_number || d.passport_number || '').trim();
  if (!identityNumber) return c.json({ error: 'No. KTP / paspor belum diisi.' }, 400);

  const empId = makeId('emp');
  const onboardingDefaults = [
    { title: 'Collect KTP, NPWP, BPJS & Bank Account details', role: 'HR', done: true },
    { title: 'Issue employment contract / offer letter', role: 'HR', done: false },
    { title: 'Provision company email & openHR login', role: 'IT', done: false },
    { title: 'Assign laptop / access card in Assets', role: 'IT', done: false },
    { title: 'Team orientation & probation KPI setup', role: 'Manager', done: false },
  ];

  const filesRes = await c.env.DB.prepare(`SELECT * FROM onboarding_invite_files WHERE invite_id = ?`)
    .bind(invite.id)
    .all<any>();
  const docTypeMap: Record<string, string> = {
    ktp: 'ktp',
    npwp: 'npwp',
    kk: 'kk',
    certificate: 'certificate',
    passport: 'other',
    other: 'other',
  };

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO employees (
        id, tenant_id, company_id, branch_id, department_id, nik, full_name,
        ktp_number, npwp_number, date_of_birth, place_of_birth, gender, religion, marital_status,
        ptkp_status, address, phone, personal_email,
        nationality, is_foreign_worker, passport_number, passport_expiry_date,
        bank_name, bank_account_number, bank_account_holder, bpjs_kesehatan_number, bpjs_tk_number,
        emergency_contact_name, emergency_contact_phone, emergency_contact_relation,
        employment_status, lifecycle_status, join_date, job_title, base_salary
      ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      empId,
      company?.id || 'comp-001',
      body.branch_id || branchFallback?.id || 'br-001',
      body.department_id || deptFallback?.id || 'dept-001',
      nik,
      d.full_name || invite.full_name,
      identityNumber,
      d.npwp_number || null,
      d.date_of_birth,
      d.place_of_birth,
      d.gender,
      d.religion || 'Other',
      d.marital_status,
      ptkp,
      d.address,
      d.phone || invite.phone || '-',
      d.personal_email,
      d.nationality || 'Indonesia',
      isForeign ? 1 : 0,
      d.passport_number || null,
      d.passport_expiry_date || null,
      d.bank_name || 'BCA',
      d.bank_account_number || '',
      d.bank_account_holder || d.full_name || invite.full_name,
      d.bpjs_kesehatan_number || null,
      d.bpjs_tk_number || null,
      d.emergency_contact_name || null,
      d.emergency_contact_phone || null,
      d.emergency_contact_relation || null,
      employmentStatus,
      employmentStatus === 'probation' ? 'probation' : 'active',
      joinDate,
      jobTitle,
      salary
    ),
    c.env.DB.prepare(
      `UPDATE onboarding_invites SET status = 'converted', employee_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).bind(empId, invite.id),
    ...onboardingDefaults.map((t) =>
      c.env.DB.prepare(
        `INSERT INTO onboarding_tasks (id, employee_id, title, owner_role, is_completed, completed_at)
         VALUES (?, ?, ?, ?, ?, ${t.done ? 'CURRENT_TIMESTAMP' : 'NULL'})`
      ).bind(makeId('onb'), empId, t.title, t.role, t.done ? 1 : 0)
    ),
    ...(filesRes.results || []).map((f) =>
      c.env.DB.prepare(
        `INSERT INTO employee_documents (id, tenant_id, employee_id, document_type, file_name, file_key, file_size, mime_type)
         VALUES (?, 'default', ?, ?, ?, ?, ?, ?)`
      ).bind(
        makeId('doc'),
        empId,
        docTypeMap[f.doc_type] || 'other',
        f.file_name,
        f.file_key,
        f.file_size || 0,
        f.mime_type || 'application/octet-stream'
      )
    ),
  ]);

  // Auto-attach any signed simple-sign documents from this onboarding invite to the new employee
  try {
    const signedRows = await c.env.DB.prepare(
      `SELECT id, original_file_name, signed_pdf_key FROM simple_sign_requests
       WHERE invite_id = ? AND status = 'signed' AND signed_pdf_key IS NOT NULL`
    )
      .bind(invite.id)
      .all<any>();
    for (const s of signedRows.results || []) {
      const signedName = String(s.original_file_name || 'Offer_Letter.pdf').replace(/\.pdf$/i, '_Signed.pdf');
      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO employee_documents (id, tenant_id, employee_id, document_type, file_name, file_key, file_size, mime_type)
           VALUES (?, 'default', ?, 'contract', ?, ?, 0, 'application/pdf')`
        ).bind(makeId('doc'), empId, signedName, s.signed_pdf_key),
        c.env.DB.prepare(
          `UPDATE simple_sign_requests SET employee_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        ).bind(empId, s.id),
      ]);
    }
  } catch {
    // Non-fatal if table not yet migrated
  }

  return c.json({ employee_id: empId, nik }, 201);
});

// Store generated Offer Letter PDF in employee documents & mark offer-letter task complete
recruitmentRoutes.post('/hires/:empId/offer-letter', async (c) => {
  const empId = c.req.param('empId');
  const emp = await c.env.DB.prepare(`SELECT id FROM employees WHERE id = ?`).bind(empId).first<any>();
  if (!emp) return c.json({ error: 'Karyawan tidak ditemukan.' }, 404);

  const body = await c.req.parseBody();
  const file = body.file;
  if (!(file instanceof File)) {
    return c.json({ error: 'File Offer Letter PDF wajib diunggah.' }, 400);
  }

  const safeName = String(file.name || 'Offer_Letter.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileKey = `docs/${empId}/${Date.now()}-${safeName}`;
  const data = await file.arrayBuffer();
  await putFile(c.env, {
    key: fileKey,
    data,
    contentType: file.type || 'application/pdf',
  });

  const docId = makeId('doc');
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO employee_documents (id, tenant_id, employee_id, document_type, file_name, file_key, file_size, mime_type)
       VALUES (?, 'default', ?, 'contract', ?, ?, ?, ?)`
    ).bind(docId, empId, safeName, fileKey, data.byteLength, file.type || 'application/pdf'),
    c.env.DB.prepare(
      `UPDATE onboarding_tasks
       SET is_completed = 1, completed_at = CURRENT_TIMESTAMP
       WHERE employee_id = ? AND LOWER(title) LIKE '%offer letter%'`
    ).bind(empId),
  ]);

  return c.json({ docId, fileKey, fileName: safeName }, 201);
});

async function ensureOfferLetterTemplateTable(env: Bindings) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS offer_letter_templates (
      tenant_id TEXT PRIMARY KEY DEFAULT 'default',
      template_json TEXT NOT NULL,
      updated_by TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}

// Get saved company-wide Offer Letter template
recruitmentRoutes.get('/offer-letter-template', async (c) => {
  try {
    const row = await c.env.DB.prepare(
      `SELECT template_json, updated_at FROM offer_letter_templates WHERE tenant_id = 'default' LIMIT 1`
    ).first<any>();
    if (!row?.template_json) return c.json({ template: null, updated_at: null });
    return c.json({ template: JSON.parse(row.template_json), updated_at: row.updated_at || null });
  } catch {
    return c.json({ template: null, updated_at: null });
  }
});

// Save company-wide Offer Letter template
recruitmentRoutes.put('/offer-letter-template', async (c) => {
  const body = await c.req.json().catch(() => null);
  const template = body?.template ?? body;
  if (!template || typeof template !== 'object' || !Array.isArray(template.blocks) || !Array.isArray(template.detailLines)) {
    return c.json({ error: 'Format template Offer Letter tidak valid.' }, 400);
  }
  await ensureOfferLetterTemplateTable(c.env);
  const user = c.get('user');
  const json = JSON.stringify(template);
  await c.env.DB.prepare(
    `INSERT INTO offer_letter_templates (tenant_id, template_json, updated_by, updated_at)
     VALUES ('default', ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(tenant_id) DO UPDATE SET
       template_json = excluded.template_json,
       updated_by = excluded.updated_by,
       updated_at = CURRENT_TIMESTAMP`
  )
    .bind(json, user.userId)
    .run();

  return c.json({ template, message: 'Template Offer Letter disimpan.' });
});

// Reset saved Offer Letter template back to built-in default
recruitmentRoutes.delete('/offer-letter-template', async (c) => {
  try {
    await c.env.DB.prepare(`DELETE FROM offer_letter_templates WHERE tenant_id = 'default'`).run();
  } catch {
    // ignore if table does not exist yet
  }
  return c.json({ reset: true });
});
