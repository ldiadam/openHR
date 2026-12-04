import { jsPDF } from 'jspdf';

export interface TaskReportPdfOptions {
  companyName: string;
  task: {
    reference_no?: string;
    title?: string;
    description?: string;
    category?: string;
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
  }>;
  attachments?: Array<{
    file_name?: string;
    file_size?: number;
    created_at?: string;
  }>;
}

function fmtDateTime(val?: string | null): string {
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

export function downloadTaskReportPdf(opts: TaskReportPdfOptions) {
  const { companyName, task, activities = [], attachments = [] } = opts;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 16;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 18) {
      doc.addPage();
      y = 16;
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
    y += 10;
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

  // Clean green status pill
  const pillW = Math.max(28, doc.getTextWidth(`STATUS: ${statusText}`) + 6);
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(pageW - margin - pillW, y + 6, pillW, 5.5, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(4, 120, 87);
  doc.text(`STATUS: ${statusText}`, pageW - margin - pillW / 2, y + 9.8, { align: 'center' });

  y += 16;

  // Section A: Task Details
  drawSectionTitle('Section A : Task Details');

  const categoryLabel = task.category
    ? String(task.category).replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
    : '-';

  const metaPairs: Array<[string, string]> = [
    ['Reference No', task.reference_no || '-'],
    ['Category', categoryLabel],
    ['Priority', String(task.priority || '-').toUpperCase()],
    ['Due Date / Time', fmtDateTime(task.due_at)],
    [
      'Assignor',
      `${task.assignor_name || '-'}${task.assignor_department ? ` (${task.assignor_department})` : ''}`,
    ],
    [
      'Assignee',
      `${task.assignee_name || '-'}${task.assignee_department ? ` (${task.assignee_department})` : ''}`,
    ],
    ['Created At', fmtDateTime(task.created_at)],
    ['Completed At', fmtDateTime(task.completed_at)],
  ];

  // Add custom reference_meta fields if present
  if (task.reference_meta && typeof task.reference_meta === 'object') {
    for (const [k, v] of Object.entries(task.reference_meta)) {
      if (v) metaPairs.push([k, String(v)]);
    }
  }

  const colW = contentW / 2;
  for (let i = 0; i < metaPairs.length; i += 2) {
    ensureSpace(11);
    const left = metaPairs[i];
    const right = metaPairs[i + 1];

    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, colW - 1, 10, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(left[0], margin + 2.5, y + 3.8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(doc.splitTextToSize(left[1], colW - 6)[0] || '-', margin + 2.5, y + 8);

    if (right) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin + colW + 1, y, colW - 1, 10, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(right[0], margin + colW + 3.5, y + 3.8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(doc.splitTextToSize(right[1], colW - 6)[0] || '-', margin + colW + 3.5, y + 8);
    }
    y += 11;
  }

  // Subject & Description
  ensureSpace(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Subject / Task Title:', margin, y + 3);
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(task.title || '-', contentW);
  doc.text(titleLines, margin, y + 2);
  y += titleLines.length * 4.5 + 3;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Task Description:', margin, y + 2);
  y += 4.5;
  const descLines = doc.splitTextToSize(task.description || '-', contentW - 6);
  const descH = Math.max(10, descLines.length * 4.2 + 4);
  ensureSpace(descH + 4);
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentW, descH, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(descLines, margin + 3, y + 4.5);
  y += descH + 6;

  // Section B: Activity Timeline
  drawSectionTitle(`Section B : Execution & Activity Timeline (${activities.length})`);
  if (activities.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No activity entries recorded.', margin + 2, y + 3);
    y += 8;
  } else {
    // Table Header (total contentW = 182mm: Date 29, Actor 36, Action 37, Notes 80)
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
      const actionLabel = String(act.action_type || '-')
        .replace(/_/g, ' ')
        .toUpperCase();
      const actorLines = doc.splitTextToSize(act.actor_name || '-', wActor);
      const actionLines = doc.splitTextToSize(actionLabel, wAction);
      const noteLines = doc.splitTextToSize(act.note || '-', wNotes);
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

  // Section C: Completion & Approval Sign-Off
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
  const generatedAt = new Date().toLocaleString();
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
