import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { makeId } from '../utils/id';

export const surveyRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

surveyRoutes.use('*', authMiddleware);

surveyRoutes.get('/', async (c) => {
  const user = c.get('user');
  const [surveysRes, votesRes, responsesRes] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM surveys ORDER BY status ASC, created_at DESC`).all<any>(),
    user.employeeId
      ? c.env.DB.prepare(`SELECT survey_id FROM survey_votes_tracking WHERE employee_id = ?`)
          .bind(user.employeeId)
          .all<any>()
      : Promise.resolve({ results: [] }),
    c.env.DB.prepare(`SELECT * FROM survey_responses`).all<any>(),
  ]);

  const votedIds = new Set((votesRes.results || []).map((v: any) => v.survey_id));
  const responses = responsesRes.results || [];
  const isAdminOrMgr = user.role === 'owner_admin' || user.role === 'manager';

  const surveys = (surveysRes.results || []).map((s: any) => {
    let options: string[] = [];
    try {
      const parsed = s.options_json ? JSON.parse(s.options_json) : [];
      if (Array.isArray(parsed)) options = parsed.map(String);
    } catch {
      options = [];
    }

    const sResps = responses.filter((r: any) => r.survey_id === s.id);
    const optionCounts: Record<string, number> = {};
    options.forEach((opt) => (optionCounts[opt] = 0));

    let promoters = 0;
    let detractors = 0;
    let scoreSum = 0;
    let scoreCount = 0;

    for (const r of sResps) {
      if (r.selected_option) {
        optionCounts[r.selected_option] = (optionCounts[r.selected_option] || 0) + 1;
      }
      if (r.rating_score !== null && r.rating_score !== undefined) {
        const sc = Number(r.rating_score);
        scoreSum += sc;
        scoreCount++;
        if (s.survey_type === 'enps') {
          if (sc >= 9) promoters++;
          else if (sc <= 6) detractors++;
        }
      }
    }

    const enps =
      s.survey_type === 'enps' && scoreCount > 0
        ? Math.round(((promoters - detractors) / scoreCount) * 100)
        : null;

    return {
      ...s,
      options,
      total_responses: sResps.length,
      has_responded: votedIds.has(s.id),
      option_counts: optionCounts,
      avg_score: scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : null,
      enps_score: enps,
      recent_comments: isAdminOrMgr
        ? sResps.filter((r: any) => r.comment).map((r: any) => r.comment).slice(0, 20)
        : [],
    };
  });

  return c.json({ surveys });
});

surveyRoutes.post('/', requireRole(['owner_admin', 'manager']), async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const title = String(body.title || '').trim();
  const surveyType = ['poll', 'enps', 'pulse'].includes(String(body.survey_type || ''))
    ? String(body.survey_type)
    : 'poll';
  const options = Array.isArray(body.options)
    ? body.options.map((o: any) => String(o).trim()).filter(Boolean)
    : [];

  if (!title) return c.json({ error: 'Judul survei wajib diisi.' }, 400);
  if (surveyType === 'poll' && options.length < 2) {
    return c.json({ error: 'Polling minimal memiliki 2 pilihan.' }, 400);
  }

  const id = makeId('srv');
  await c.env.DB.prepare(
    `INSERT INTO surveys (id, tenant_id, title, description, survey_type, options_json, is_anonymous, status, closes_at, created_by)
     VALUES (?, 'default', ?, ?, ?, ?, ?, 'active', ?, ?)`
  )
    .bind(
      id,
      title,
      body.description ? String(body.description).trim() : null,
      surveyType,
      JSON.stringify(options),
      body.is_anonymous === false ? 0 : 1,
      body.closes_at || null,
      user.userId
    )
    .run();

  return c.json({ message: 'Survei / polling berhasil dibuat.', id }, 201);
});

surveyRoutes.post('/:id/respond', async (c) => {
  const user = c.get('user');
  const surveyId = c.req.param('id');
  if (!user.employeeId) return c.json({ error: 'Akun tidak terhubung ke karyawan.' }, 400);

  const survey = await c.env.DB.prepare(`SELECT * FROM surveys WHERE id = ?`).bind(surveyId).first<any>();
  if (!survey) return c.json({ error: 'Survei tidak ditemukan.' }, 404);
  if (survey.status !== 'active') return c.json({ error: 'Survei sudah ditutup.' }, 400);

  const already = await c.env.DB.prepare(
    `SELECT 1 FROM survey_votes_tracking WHERE survey_id = ? AND employee_id = ?`
  )
    .bind(surveyId, user.employeeId)
    .first();
  if (already) return c.json({ error: 'Anda sudah mengirimkan tanggapan pada survei ini.' }, 409);

  const body = await c.req.json();
  const selectedOption = body.selected_option ? String(body.selected_option).trim() : null;
  const ratingScore = body.rating_score !== undefined && body.rating_score !== null ? Number(body.rating_score) : null;
  const comment = body.comment ? String(body.comment).trim() : null;

  await c.env.DB.prepare(
    `INSERT INTO survey_votes_tracking (survey_id, employee_id) VALUES (?, ?)`
  )
    .bind(surveyId, user.employeeId)
    .run();

  await c.env.DB.prepare(
    `INSERT INTO survey_responses (id, survey_id, employee_id, selected_option, rating_score, comment)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      makeId('srsp'),
      surveyId,
      survey.is_anonymous === 1 ? null : user.employeeId,
      selectedOption,
      Number.isFinite(ratingScore) ? ratingScore : null,
      comment
    )
    .run();

  return c.json({ message: 'Terima kasih, tanggapan Anda telah dicatat.' });
});

surveyRoutes.put('/:id', requireRole(['owner_admin', 'manager']), async (c) => {
  const body = await c.req.json();
  await c.env.DB.prepare(`UPDATE surveys SET status = COALESCE(?, status) WHERE id = ?`)
    .bind(body.status || null, c.req.param('id'))
    .run();
  return c.json({ message: 'Status survei diperbarui.' });
});

surveyRoutes.delete('/:id', requireRole(['owner_admin']), async (c) => {
  await c.env.DB.prepare(`DELETE FROM surveys WHERE id = ?`).bind(c.req.param('id')).run();
  return c.json({ message: 'Survei dihapus.' });
});
