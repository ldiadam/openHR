import { Bindings } from '../types';
import { sendEmail } from './smtp';
import { logBackgroundError } from './error-logger';
import { makeId } from '../utils/id';

export type ReminderStage = 'reminder' | 'alert1' | 'alert2' | 'warning';

export interface TmsReminderCandidate {
  id: string;
  reference_no: string;
  title: string;
  priority: string;
  status: string;
  due_at: string;
  assignor_id: string;
  assignee_id: string;
  reminder_minutes: number | null;
  alert1_minutes: number | null;
  alert2_minutes: number | null;
  warning_minutes: number | null;
  reminder_sent_at?: string | null;
  alert1_sent_at?: string | null;
  alert2_sent_at?: string | null;
  warning_sent_at?: string | null;
  assignee_name?: string | null;
  assignee_email?: string | null;
  assignor_name?: string | null;
  assignor_email?: string | null;
}

const ACTIVE_STATUSES = new Set(['open', 'in_progress', 'rescheduled']);

export function parseDueAtMs(dueAt: string | null | undefined): number | null {
  const raw = String(dueAt || '').trim();
  if (!raw) return null;

  // If explicit timezone (Z or +/-HH:MM), parse directly
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? null : ms;
  }

  // Normalize "YYYY-MM-DD HH:mm" or "YYYY-MM-DDTHH:mm" as Asia/Jakarta (+07:00)
  const normalized = raw.replace(' ', 'T');
  const withSec = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(normalized)
    ? `${normalized}:00+07:00`
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(normalized)
      ? `${normalized}+07:00`
      : /^\d{4}-\d{2}-\d{2}$/.test(normalized)
        ? `${normalized}T17:00:00+07:00`
        : normalized;

  const ms = Date.parse(withSec);
  return Number.isNaN(ms) ? null : ms;
}

export function evaluateTaskReminderStage(
  task: TmsReminderCandidate,
  nowMs: number
): ReminderStage | null {
  if (!ACTIVE_STATUSES.has(String(task.status || ''))) return null;
  const dueMs = parseDueAtMs(task.due_at);
  if (dueMs === null) return null;

  const minutesUntilDue = (dueMs - nowMs) / 60_000;
  const minutesOverdue = -minutesUntilDue;

  const remMin = Number(task.reminder_minutes ?? 30) || 0;
  const a1Min = Number(task.alert1_minutes ?? 30) || 0;
  const a2Min = Number(task.alert2_minutes ?? 45) || 0;
  const warnMin = Number(task.warning_minutes ?? 60) || 0;

  // Highest overdue stage first (prevents multi-email spam on stale tasks)
  if (warnMin > 0 && !task.warning_sent_at && minutesOverdue >= warnMin) {
    return 'warning';
  }
  if (a2Min > 0 && !task.alert2_sent_at && minutesOverdue >= a2Min) {
    return 'alert2';
  }
  if (a1Min > 0 && !task.alert1_sent_at && minutesOverdue >= a1Min) {
    return 'alert1';
  }
  if (remMin > 0 && !task.reminder_sent_at && minutesUntilDue <= remMin && minutesOverdue < (a1Min || 30)) {
    return 'reminder';
  }
  return null;
}

async function fetchCandidateTasks(db: D1Database): Promise<TmsReminderCandidate[]> {
  const rows = await db
    .prepare(
      `SELECT t.id, t.reference_no, t.title, t.priority, t.status, t.due_at,
              t.assignor_id, t.assignee_id,
              t.reminder_minutes, t.alert1_minutes, t.alert2_minutes, t.warning_minutes,
              t.reminder_sent_at, t.alert1_sent_at, t.alert2_sent_at, t.warning_sent_at,
              ae.full_name AS assignee_name,
              COALESCE(
                (SELECT u.email FROM users u WHERE u.employee_id = t.assignee_id LIMIT 1),
                ae.company_email,
                ae.personal_email
              ) AS assignee_email,
              ar.full_name AS assignor_name,
              COALESCE(
                (SELECT u.email FROM users u WHERE u.employee_id = t.assignor_id LIMIT 1),
                ar.company_email,
                ar.personal_email
              ) AS assignor_email
       FROM tasks t
       LEFT JOIN employees ae ON ae.id = t.assignee_id
       LEFT JOIN employees ar ON ar.id = t.assignor_id
       WHERE t.status IN ('open', 'in_progress', 'rescheduled')
         AND t.due_at IS NOT NULL
         AND t.due_at != ''
         AND (
           t.reminder_sent_at IS NULL
           OR t.alert1_sent_at IS NULL
           OR t.alert2_sent_at IS NULL
           OR t.warning_sent_at IS NULL
         )
       ORDER BY t.due_at ASC
       LIMIT 100`
    )
    .all<TmsReminderCandidate>();

  return rows.results || [];
}

export async function getPendingTmsReminders(db: D1Database, nowMs = Date.now()) {
  const [tasks, lastRun] = await Promise.all([
    fetchCandidateTasks(db).catch(() => [] as TmsReminderCandidate[]),
    db
      .prepare(`SELECT * FROM scheduler_runs WHERE job_name = 'tms_reminders' LIMIT 1`)
      .first<any>()
      .catch(() => null),
  ]);

  const items = tasks
    .map((t) => {
      const stage = evaluateTaskReminderStage(t, nowMs);
      if (!stage) return null;
      return {
        id: t.id,
        reference_no: t.reference_no,
        title: t.title,
        due_at: t.due_at,
        status: t.status,
        stage,
        assignee_name: t.assignee_name || '-',
        assignee_email: t.assignee_email || null,
      };
    })
    .filter(Boolean);

  return {
    pending_count: items.length,
    items,
    last_run: lastRun || null,
  };
}

function stageLabel(stage: ReminderStage): { id: string; en: string; badge: string } {
  switch (stage) {
    case 'reminder':
      return { id: 'Pengingat Tenggat', en: 'Due Soon Reminder', badge: 'REMINDER' };
    case 'alert1':
      return { id: 'Peringatan Terlambat (Alert 1)', en: 'Overdue Alert 1', badge: 'ALERT 1' };
    case 'alert2':
      return { id: 'Eskalasi Terlambat (Alert 2)', en: 'Overdue Escalation (Alert 2)', badge: 'ALERT 2' };
    case 'warning':
      return { id: 'Peringatan Akhir (Warning)', en: 'Final Overdue Warning', badge: 'WARNING' };
  }
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function runTmsReminders(
  env: Bindings,
  opts?: { nowMs?: number; trigger?: 'cron' | 'manual' }
): Promise<{ checked: number; due: number; sent: number; trigger: string }> {
  const nowMs = opts?.nowMs ?? Date.now();
  const trigger = opts?.trigger || 'cron';

  try {
    const tasks = await fetchCandidateTasks(env.DB);
    const dueList: Array<{ task: TmsReminderCandidate; stage: ReminderStage }> = [];

    for (const task of tasks) {
      const stage = evaluateTaskReminderStage(task, nowMs);
      if (stage) dueList.push({ task, stage });
    }

    let sent = 0;
    if (dueList.length > 0) {
      const comp = await env.DB.prepare(`SELECT name FROM companies LIMIT 1`).first<any>().catch(() => null);
      const companyName = String(comp?.name || 'openHR').trim();
      const appUrl = (env.APP_URL || '').replace(/\/+$/, '');
      const tasksUrl = appUrl ? `${appUrl}/tasks` : '/tasks';

      for (const { task, stage } of dueList) {
        const lbl = stageLabel(stage);
        const recipients = new Set<string>();
        if (task.assignee_email && task.assignee_email.includes('@')) {
          recipients.add(task.assignee_email.trim());
        }
        // Alert 2 & Warning escalate to assignor as well
        if (
          (stage === 'alert2' || stage === 'warning') &&
          task.assignor_email &&
          task.assignor_email.includes('@')
        ) {
          recipients.add(task.assignor_email.trim());
        }

        const subject = `[${task.reference_no}] ${lbl.badge}: ${task.title}`;
        const textBody =
          `[${companyName} · TMS ${lbl.badge}]\n\n` +
          `${lbl.id} / ${lbl.en}\n` +
          `Tugas: ${task.title} (${task.reference_no})\n` +
          `PIC: ${task.assignee_name || '-'}\n` +
          `Tenggat: ${task.due_at}\n` +
          `Status: ${task.status}\n\n` +
          `Buka TMS: ${tasksUrl}`;

        const htmlBody = `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
          <div style="max-width:540px;margin:0 auto;background:#fff;border-radius:14px;border:1px solid #e2e8f0;overflow:hidden;">
            <div style="background:#10293D;padding:18px 24px;color:#fff;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#2dd4bf;">${escapeHtml(companyName)} · TMS ${lbl.badge}</div>
              <div style="margin-top:4px;font-size:16px;font-weight:700;">${escapeHtml(task.title)}</div>
            </div>
            <div style="padding:22px 24px;font-size:13px;line-height:1.6;color:#334155;">
              <p style="margin:0 0 12px;"><strong>${escapeHtml(lbl.id)}</strong> (${escapeHtml(lbl.en)})</p>
              <div style="padding:14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
                <div><strong>Ref:</strong> ${escapeHtml(task.reference_no)}</div>
                <div style="margin-top:4px;"><strong>PIC / Assignee:</strong> ${escapeHtml(task.assignee_name || '-')}</div>
                <div style="margin-top:4px;"><strong>Tenggat / Due:</strong> ${escapeHtml(task.due_at)}</div>
                <div style="margin-top:4px;"><strong>Status:</strong> ${escapeHtml(task.status)}</div>
              </div>
              <div style="margin-top:18px;text-align:center;">
                <a href="${escapeHtml(tasksUrl)}" style="display:inline-block;padding:10px 20px;border-radius:8px;background:#10293D;color:#fff;font-weight:600;text-decoration:none;">Buka Tugas / Open Task</a>
              </div>
            </div>
          </div>
        </body></html>`;

        for (const to of recipients) {
          await sendEmail(env, {
            to,
            subject,
            text: textBody,
            html: htmlBody,
            type: 'general',
          });
          sent += 1;
        }

        // Stamp the fired stage (and any lower stages so stale tasks don't re-fire older alerts)
        const nowIso = new Date(nowMs).toISOString();
        const setReminder = stage === 'reminder' || stage === 'alert1' || stage === 'alert2' || stage === 'warning';
        const setAlert1 = stage === 'alert1' || stage === 'alert2' || stage === 'warning';
        const setAlert2 = stage === 'alert2' || stage === 'warning';
        const setWarning = stage === 'warning';

        await env.DB.prepare(
          `UPDATE tasks
           SET reminder_sent_at = CASE WHEN ? = 1 AND reminder_sent_at IS NULL THEN ? ELSE reminder_sent_at END,
               alert1_sent_at   = CASE WHEN ? = 1 AND alert1_sent_at IS NULL THEN ? ELSE alert1_sent_at END,
               alert2_sent_at   = CASE WHEN ? = 1 AND alert2_sent_at IS NULL THEN ? ELSE alert2_sent_at END,
               warning_sent_at  = CASE WHEN ? = 1 AND warning_sent_at IS NULL THEN ? ELSE warning_sent_at END
           WHERE id = ?`
        )
          .bind(
            setReminder ? 1 : 0,
            nowIso,
            setAlert1 ? 1 : 0,
            nowIso,
            setAlert2 ? 1 : 0,
            nowIso,
            setWarning ? 1 : 0,
            nowIso,
            task.id
          )
          .run();

        // Record in task activity timeline
        await env.DB.prepare(
          `INSERT INTO task_activities (id, task_id, actor_id, actor_name, action_type, status_after, note, meta_json)
           VALUES (?, ?, 'system', 'TMS Scheduler', 'reminder_sent', ?, ?, ?)`
        )
          .bind(
            makeId('tact'),
            task.id,
            task.status,
            `${lbl.id} dikirim ke ${Array.from(recipients).join(', ') || '(no email)'}`,
            JSON.stringify({ stage, trigger, recipients: Array.from(recipients) })
          )
          .run()
          .catch(() => {});
      }
    }

    const summary =
      dueList.length === 0
        ? `Checked ${tasks.length} active task(s); no reminders due.`
        : `Sent ${sent} email(s) for ${dueList.length} task(s).`;

    await env.DB.prepare(
      `INSERT INTO scheduler_runs (job_name, last_run_at, last_status, last_sent_count, last_summary)
       VALUES ('tms_reminders', CURRENT_TIMESTAMP, 'ok', ?, ?)
       ON CONFLICT(job_name) DO UPDATE SET
         last_run_at = CURRENT_TIMESTAMP,
         last_status = 'ok',
         last_sent_count = excluded.last_sent_count,
         last_summary = excluded.last_summary`
    )
      .bind(sent, `[${trigger}] ${summary}`)
      .run()
      .catch(() => {});

    return { checked: tasks.length, due: dueList.length, sent, trigger };
  } catch (err) {
    await logBackgroundError(env, 'cron:tms-reminders', err, { trigger });
    await env.DB.prepare(
      `INSERT INTO scheduler_runs (job_name, last_run_at, last_status, last_sent_count, last_summary)
       VALUES ('tms_reminders', CURRENT_TIMESTAMP, 'error', 0, ?)
       ON CONFLICT(job_name) DO UPDATE SET
         last_run_at = CURRENT_TIMESTAMP,
         last_status = 'error',
         last_sent_count = 0,
         last_summary = excluded.last_summary`
    )
      .bind(err instanceof Error ? err.message.slice(0, 240) : String(err))
      .run()
      .catch(() => {});
    throw err;
  }
}
