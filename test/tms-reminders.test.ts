import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDueAtMs,
  evaluateTaskReminderStage,
  TmsReminderCandidate,
} from '../src/services/tms-reminders';

function baseTask(overrides: Partial<TmsReminderCandidate> = {}): TmsReminderCandidate {
  return {
    id: 'task-1',
    reference_no: 'TMS 261207 000001',
    title: 'Inspect PLC Panel',
    priority: 'high',
    status: 'open',
    due_at: '2026-12-07 15:00', // 15:00 WIB (+07:00)
    assignor_id: 'emp-mgr',
    assignee_id: 'emp-1',
    reminder_minutes: 30,
    alert1_minutes: 30,
    alert2_minutes: 45,
    warning_minutes: 60,
    reminder_sent_at: null,
    alert1_sent_at: null,
    alert2_sent_at: null,
    warning_sent_at: null,
    ...overrides,
  };
}

test('parseDueAtMs interprets local WIB timestamps and explicit ISO timestamps', () => {
  const wib = parseDueAtMs('2026-12-07 15:00');
  const iso = parseDueAtMs('2026-12-07T08:00:00Z');
  assert.equal(wib, iso);
});

test('evaluateTaskReminderStage steps cleanly through reminder -> alert1 -> alert2 -> warning', () => {
  const dueMs = parseDueAtMs('2026-12-07 15:00')!;

  // 60 min before due -> nothing yet
  assert.equal(evaluateTaskReminderStage(baseTask(), dueMs - 60 * 60_000), null);

  // 20 min before due (within 30 min reminder window) -> reminder
  assert.equal(evaluateTaskReminderStage(baseTask(), dueMs - 20 * 60_000), 'reminder');

  // Already sent reminder, 10 min before due -> null
  assert.equal(
    evaluateTaskReminderStage(baseTask({ reminder_sent_at: '2026-12-07T07:40:00Z' }), dueMs - 10 * 60_000),
    null
  );

  // 35 min overdue -> alert1
  assert.equal(
    evaluateTaskReminderStage(baseTask({ reminder_sent_at: '2026-12-07T07:40:00Z' }), dueMs + 35 * 60_000),
    'alert1'
  );

  // 50 min overdue -> alert2
  assert.equal(
    evaluateTaskReminderStage(
      baseTask({ reminder_sent_at: '2026-12-07T07:40:00Z', alert1_sent_at: '2026-12-07T08:35:00Z' }),
      dueMs + 50 * 60_000
    ),
    'alert2'
  );

  // 70 min overdue -> warning
  assert.equal(
    evaluateTaskReminderStage(
      baseTask({
        reminder_sent_at: '2026-12-07T07:40:00Z',
        alert1_sent_at: '2026-12-07T08:35:00Z',
        alert2_sent_at: '2026-12-07T08:50:00Z',
      }),
      dueMs + 70 * 60_000
    ),
    'warning'
  );

  // All sent -> null
  assert.equal(
    evaluateTaskReminderStage(
      baseTask({
        reminder_sent_at: 'x',
        alert1_sent_at: 'x',
        alert2_sent_at: 'x',
        warning_sent_at: 'x',
      }),
      dueMs + 120 * 60_000
    ),
    null
  );
});

test('evaluateTaskReminderStage ignores approved and pending_approval tasks', () => {
  const dueMs = parseDueAtMs('2026-12-07 15:00')!;
  assert.equal(evaluateTaskReminderStage(baseTask({ status: 'approved' }), dueMs + 90 * 60_000), null);
  assert.equal(evaluateTaskReminderStage(baseTask({ status: 'pending_approval' }), dueMs + 90 * 60_000), null);
});
