import { jsPDF } from 'jspdf';

export interface TaskReportPdfOptions {
  companyName: string;
  task: {
    reference_no?: string;
    title?: string;
    description?: string;
    category?: string;
    router_type?: string;
    priority?: string;
    status?: string;
    assignor_name?: string;
    assignor_nik?: string;
    assignor_department?: string;
    assignee_name?: string;
    assignee_nik?: string;
    assignee_department?: string;
    created_at?: string;
    due_at?: string;
    reminder_minutes?: number;
    alert1_minutes?: number;
    alert2_minutes?: number;
    warning_minutes?: number;
    completed_at?: string;
    completed_by_name?: string;
    completion_remarks?: string;
    approved_at?: string;
    approved_by_name?: string;
    approval_remarks?: string;
    reference_meta?: Record<string, string>;
  };
  activities?: Array<{
    created_at?: string;
    actor_name?: string;
    action_type?: string;
    note?: string;
    meta_json?: string | null;
  }>;
  attachments?: Array<{
    file_name?: string;
    file_size?: number;
    created_at?: string;
  }>;
}

function toGmt7Parts(val?: string | null): { date: string; time: string; dateTime: string } | null {
  if (!val) return null;
  const raw = String(val).trim();
  if (!raw) return null;
  // SQLite CURRENT_TIMESTAMP is UTC ("YYYY-MM-DD HH:MM:SS" or ISO with Z)
  const hasTz = /Z$|[+-]\d{2}:?\d{2}$/i.test(raw);
  const iso = raw.includes('T') ? (hasTz ? raw : `${raw}Z`) : `${raw.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  const hour = get('hour') === '24' ? '00' : get('hour');
  const time = `${hour}:${get('minute')}`;
  return { date, time, dateTime: `${date} ${time}` };
}

function fmtDateTime(val?: string | null): string {
  const gmt7 = toGmt7Parts(val);
  if (gmt7) return gmt7.dateTime;
  if (!val) return '-';
  return String(val).replace('T', ' ').slice(0, 16);
}

function fmtBytes(bytes?: number): string {
  const n = Number(bytes || 0);
  if (!n) return '-';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtDhm(totalMin?: number): string {
  const m = Math.max(0, Math.round(Number(totalMin ?? 0)));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mins = m % 60;
  return `${d}d ${h}h ${mins}m`;
}

function formatActivityNote(act: { action_type?: string; note?: string; meta_json?: string | null }): string {
  const raw = String(act.note || '').trim();
  if (act.action_type === 'reminder_sent') {
    const stageMap: Record<string, string> = {
      reminder: 'Due Soon Reminder',
      alert1: 'Overdue Alert 1',
      alert2: 'Overdue Escalation (Alert 2)',
      warning: 'Final Overdue Warning',
    };
    if (act.meta_json) {
      try {
        const meta = JSON.parse(act.meta_json);
        const label = stageMap[String(meta?.stage || '')];
        if (label) {
          const list = Array.isArray(meta.recipients) && meta.recipients.length > 0
            ? meta.recipients.join(', ')
            : '(no email)';
          return `${label} sent to ${list}`;
        }
      } catch {
        // fall through to text normalization
      }
    }
    return raw
      .replace(/^Pengingat Tenggat dikirim ke\b/i, 'Due Soon Reminder sent to')
      .replace(/^Peringatan Terlambat \(Alert 1\) dikirim ke\b/i, 'Overdue Alert 1 sent to')
      .replace(/^Eskalasi Terlambat \(Alert 2\) dikirim ke\b/i, 'Overdue Escalation (Alert 2) sent to')
      .replace(/^Peringatan Akhir \(Warning\) dikirim ke\b/i, 'Final Overdue Warning sent to') || '-';
  }
  return raw || '-';
}

function titleCase(val?: string | null): string {
  if (!val) return '-';
  return String(val)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function downloadTaskReportPdf(opts: TaskReportPdfOptions) {
  const { companyName, task, activities = [], attachments = [] } = opts;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 14;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 16) {
      doc.addPage();
      y = 14;
    }
  };

  const drawSectionTitle = (title: string) => {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(title.toUpperCase(), margin, y + 4);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.line(margin, y + 6, pageW - margin, y + 6);
    doc.setLineWidth(0.2);
    y += 9;
  };

  const drawSubHeading = (title: string) => {
    ensureSpace(8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(title, margin, y + 3.5);
    y += 5;
  };

  const drawGridCells = (cells: Array<[string, string]>, cols: number) => {
    const gap = 1.5;
    const cellW = (contentW - gap * (cols - 1)) / cols;
    for (let i = 0; i < cells.length; i += cols) {
      ensureSpace(10.5);
      for (let c = 0; c < cols; c++) {
        const item = cells[i + c];
        if (!item) continue;
        const x = margin + c * (cellW + gap);
        doc.setDrawColor(226, 232, 240);
        doc.setFillColor(248, 250, 252);
        doc.rect(x, y, cellW, 9.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(item[0], x + 2, y + 3.4);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(doc.splitTextToSize(item[1] || '-', cellW - 4)[0] || '-', x + 2, y + 7.6);
      }
      y += 10.5;
    }
  };

  // Top accent bar + Clean Corporate Header
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y, contentW, 2.2, 'F');
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('TASK COMPLETION REPORT', margin, y + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(companyName || 'openHR', margin, y + 9.5);

  const refText = task.reference_no || '-';
  const statusText = String(task.status || 'approved').toUpperCase();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(refText, pageW - margin, y + 4, { align: 'right' });

  const pillW = Math.max(28, doc.getTextWidth(`STATUS: ${statusText}`) + 6);
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(pageW - margin - pillW, y + 6, pillW, 5.5, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(4, 120, 87);
  doc.text(`STATUS: ${statusText}`, pageW - margin - pillW / 2, y + 9.8, { align: 'center' });
  y += 15;

  // SECTION A
  drawSectionTitle('Section A : Task Details');
  const meta = task.reference_meta || {};

  // A1 TMS Reference
  const createdGmt7 = toGmt7Parts(task.created_at);
  drawSubHeading('A1 TMS Reference');
  drawGridCells(
    [
      ['Reference Number', task.reference_no || '-'],
      ['Date', createdGmt7?.date || '-'],
      ['Time', createdGmt7 ? `${createdGmt7.time} (GMT+7)` : '-'],
      ['Remarks', meta.a1_remarks || 'NA'],
    ],
    4
  );

  // A2 TMS Assignor / Assignee Details
  drawSubHeading('A2 TMS Assignor / Assignee Details');
  drawGridCells(
    [
      ['Assignor', `${task.assignor_nik ? `${task.assignor_nik} - ` : ''}${task.assignor_name || '-'}`],
      ['Company', companyName || 'openHR'],
      ['Department', task.assignor_department || '-'],
      ['Assignee', `${task.assignee_nik ? `${task.assignee_nik} - ` : ''}${task.assignee_name || '-'}`],
      ['Company', companyName || 'openHR'],
      ['Department', task.assignee_department || '-'],
    ],
    3
  );

  // A3 TMS Details
  drawSubHeading('A3 TMS Details');
  drawGridCells(
    [
      ['Subject', task.title || '-'],
      ['Category', titleCase(task.category)],
      ['Routine', titleCase(task.router_type || 'adhoc')],
    ],
    3
  );

  const customFields = Object.entries(meta).filter(([k, v]) => !k.startsWith('a1_') && !k.startsWith('a2_') && !k.startsWith('a3_') && !k.startsWith('a4_') && v);
  if (customFields.length > 0) {
    drawGridCells(
      customFields.map(([k, v]) => [k, String(v)]),
      Math.min(4, customFields.length)
    );
  }

  // Detail box
  const descLines = doc.splitTextToSize(task.description || '-', contentW - 6);
  const descH = Math.max(9.5, descLines.length * 4 + 4);
  ensureSpace(descH + 6);
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentW, descH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text('Detail', margin + 2, y + 3.4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text(descLines, margin + 2, y + 7.2);
  y += descH + 2.5;

  // A4 TMS Schedule
  drawSubHeading('A4 TMS Schedule');
  const dueParts = String(task.due_at || '').split(' ');
  drawGridCells(
    [
      ['Priority', String(task.priority || '-').toUpperCase()],
      ['To Be Completed Date', dueParts[0] || '-'],
      ['To Be Completed Time', dueParts[1]?.slice(0, 5) || '-'],
      ['Completed At', fmtDateTime(task.completed_at)],
    ],
    4
  );

  // A5 Reminder & Alert
  drawSubHeading('A5 Reminder & Alert');
  drawGridCells(
    [
      ['Reminder', fmtDhm(task.reminder_minutes ?? 30)],
      ['Alert 1', fmtDhm(task.alert1_minutes ?? 30)],
      ['Alert 2', fmtDhm(task.alert2_minutes ?? 45)],
      ['Warning', fmtDhm(task.warning_minutes ?? 60)],
    ],
    4
  );
  y += 3;

  // SECTION B: Execution & Activity Timeline
  drawSectionTitle(`Section B : Execution & Activity Timeline (${activities.length})`);
  if (activities.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No activity entries recorded.', margin + 2, y + 3);
    y += 8;
  } else {
    const cDate = margin + 2;
    const cActor = margin + 31;
    const cAction = margin + 67;
    const cNotes = margin + 104;
    const wActor = 34;
    const wAction = 35;
    const wNotes = contentW - 106;

    ensureSpace(10);
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentW, 6.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Date / Time', cDate, y + 4.3);
    doc.text('Actor', cActor, y + 4.3);
    doc.text('Action', cAction, y + 4.3);
    doc.text('Notes / Remarks', cNotes, y + 4.3);
    y += 6.5;

    for (const act of activities) {
      const actionLabel = String(act.action_type || '-').replace(/_/g, ' ').toUpperCase();
      const actorLines = doc.splitTextToSize(act.actor_name || '-', wActor);
      const actionLines = doc.splitTextToSize(actionLabel, wAction);
      const noteLines = doc.splitTextToSize(formatActivityNote(act), wNotes);
      const maxLines = Math.max(1, actorLines.length, actionLines.length, noteLines.length);
      const rowH = Math.max(6.5, maxLines * 3.8 + 2.8);
      ensureSpace(rowH + 2);
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentW, rowH, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(fmtDateTime(act.created_at), cDate, y + 4.2);
      doc.text(actorLines, cActor, y + 4.2);
      doc.setFont('helvetica', 'bold');
      doc.text(actionLines, cAction, y + 4.2);
      doc.setFont('helvetica', 'normal');
      doc.text(noteLines, cNotes, y + 4.2);
      y += rowH;
    }
    y += 5;
  }

  // Attachments
  if (attachments.length > 0) {
    drawSectionTitle(`Attachments (${attachments.length})`);
    for (const att of attachments) {
      ensureSpace(7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text(
        `• ${att.file_name || 'file'} (${fmtBytes(att.file_size)}) — ${fmtDateTime(att.created_at)}`,
        margin + 2,
        y + 3.5
      );
      y += 5.5;
    }
    y += 3;
  }

  // SECTION C: Completion & Approval Sign-Off
  drawSectionTitle('Section C : Completion & Approval Sign-Off');
  const boxW = (contentW - 4) / 2;
  const compRemLines = doc.splitTextToSize(`Remarks: ${task.completion_remarks || '-'}`, boxW - 6);
  const apprRemLines = doc.splitTextToSize(`Remarks: ${task.approval_remarks || '-'}`, boxW - 6);
  const maxRemLines = Math.max(1, compRemLines.length, apprRemLines.length);
  const signBoxH = Math.max(25, 19 + maxRemLines * 3.8 + 3);
  ensureSpace(signBoxH + 4);

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, boxW, signBoxH, 'FD');
  doc.rect(margin + boxW + 4, y, boxW, signBoxH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('COMPLETED / CLOSED BY', margin + 3, y + 5.5);
  doc.text('APPROVED BY', margin + boxW + 7, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(task.completed_by_name || task.assignee_name || '-', margin + 3, y + 11);
  doc.text(task.approved_by_name || task.assignor_name || '-', margin + boxW + 7, y + 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Date: ${fmtDateTime(task.completed_at)}`, margin + 3, y + 15.5);
  doc.text(`Date: ${fmtDateTime(task.approved_at)}`, margin + boxW + 7, y + 15.5);

  doc.setTextColor(51, 65, 85);
  doc.text(compRemLines, margin + 3, y + 20.5);
  doc.text(apprRemLines, margin + boxW + 7, y + 20.5);

  // Page numbers footer
  const totalPages = doc.getNumberOfPages();
  const generatedAt = `${toGmt7Parts(new Date().toISOString())?.dateTime || new Date().toISOString().slice(0, 16)} GMT+7`;
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generated by ${companyName || 'openHR'} on ${generatedAt}`, margin, pageH - 8);
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 8, { align: 'right' });
  }

  const safeRef = (task.reference_no || 'Task_Report').replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`${safeRef}_Report.pdf`);
}
