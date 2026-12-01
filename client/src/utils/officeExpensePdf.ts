import { jsPDF } from 'jspdf';

export interface OfficeExpenseReportEntry {
  id: string;
  month: string;
  title: string;
  category: string;
  vendor?: string | null;
  payment_method: string;
  planned_amount: number;
  actual_amount?: number | null;
  due_date: string;
  status: 'planned' | 'paid' | 'skipped' | string;
  reference_no?: string | null;
  notes?: string | null;
}

export interface OfficeExpenseReportSummary {
  plannedTotal: number;
  paidTotal: number;
  remainingTotal: number;
  variance: number;
  paidCount: number;
  overdueCount: number;
  skippedCount: number;
  totalCount: number;
}

export interface OfficeExpensePdfOptions {
  companyName: string;
  logoUrl?: string | null;
  month: string;
  entries: OfficeExpenseReportEntry[];
  summary: OfficeExpenseReportSummary;
  templateLabels?: {
    currencySymbol?: string;
    preparedBy?: string;
    checkedBy?: string;
    approvedBy?: string;
  };
}

const CATEGORY_MAP: Record<string, string> = {
  rent: 'Office Rent',
  utilities: 'Electricity & Water',
  internet_telecom: 'Internet & Telecom',
  software_saas: 'Software & SaaS',
  building_maintenance: 'Building & Maintenance',
  cleaning_security: 'Cleaning & Security',
  supplies: 'Office Supplies',
  insurance: 'Insurance',
  tax_fees: 'Taxes & Fees',
  other: 'Other',
};

const METHOD_MAP: Record<string, string> = {
  transfer: 'Bank Transfer',
  auto_debit: 'Auto-Debit',
  virtual_account: 'Virtual Account',
  cash: 'Cash',
  card: 'Card',
};

function formatCurrency(amount: number, symbol = 'Rp'): string {
  return `${symbol} ${(Number(amount) || 0).toLocaleString('id-ID')}`;
}

function formatMonthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m) return month;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function generateOfficeExpenseReportPdf(options: OfficeExpensePdfOptions): Promise<Blob> {
  const {
    companyName,
    logoUrl,
    month,
    entries,
    summary,
    templateLabels,
  } = options;
  const currencySymbol = templateLabels?.currencySymbol || 'Rp';
  const preparedBy = templateLabels?.preparedBy || 'PREPARED BY';
  const checkedBy = templateLabels?.checkedBy || 'CHECKED BY';
  const approvedBy = templateLabels?.approvedBy || 'APPROVED BY';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  // Header
  if (logoUrl) {
    try {
      const img = await loadImage(logoUrl);
      const ratio = img.width / img.height || 1;
      const h = 11;
      const w = Math.min(34, h * ratio);
      doc.addImage(img, 'PNG', margin, y, w, h);
    } catch {
      // ignore logo load errors
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(companyName || 'openHR', pageWidth - margin, y + 4.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('MONTHLY OFFICE EXPENSE PLANNER REPORT', pageWidth - margin, y + 9.5, { align: 'right' });
  doc.text(`Period: ${formatMonthLabel(month)} (${month})`, pageWidth - margin, y + 13.8, { align: 'right' });

  y += 18;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 4 Summary KPI Boxes
  const gap = 3;
  const boxW = (contentWidth - gap * 3) / 4;
  const boxes = [
    {
      label: 'PLANNED BUDGET',
      value: formatCurrency(summary.plannedTotal, currencySymbol),
      sub: `${summary.totalCount - summary.skippedCount} active items`,
      bg: [248, 250, 252] as const,
      border: [203, 213, 225] as const,
      text: [15, 23, 42] as const,
    },
    {
      label: 'PAID (ACTUAL)',
      value: formatCurrency(summary.paidTotal, currencySymbol),
      sub: `${summary.paidCount} settled`,
      bg: [236, 253, 245] as const,
      border: [167, 243, 208] as const,
      text: [6, 95, 70] as const,
    },
    {
      label: 'REMAINING DUE',
      value: formatCurrency(summary.remainingTotal, currencySymbol),
      sub: summary.overdueCount > 0 ? `${summary.overdueCount} overdue` : 'On schedule',
      bg: [255, 251, 235] as const,
      border: [253, 230, 138] as const,
      text: [146, 64, 14] as const,
    },
    {
      label: 'BUDGET VARIANCE',
      value: formatCurrency(summary.variance, currencySymbol),
      sub: summary.variance >= 0 ? 'Under / on budget' : 'Over budget',
      bg: summary.variance >= 0 ? ([248, 250, 252] as const) : ([254, 242, 242] as const),
      border: summary.variance >= 0 ? ([203, 213, 225] as const) : ([252, 165, 165] as const),
      text: summary.variance >= 0 ? ([15, 23, 42] as const) : ([185, 28, 28] as const),
    },
  ];

  boxes.forEach((b, idx) => {
    const x = margin + idx * (boxW + gap);
    doc.setFillColor(b.bg[0], b.bg[1], b.bg[2]);
    doc.setDrawColor(b.border[0], b.border[1], b.border[2]);
    doc.roundedRect(x, y, boxW, 18, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(b.label, x + 2.5, y + 4.8);

    doc.setFontSize(9.5);
    doc.setTextColor(b.text[0], b.text[1], b.text[2]);
    doc.text(b.value, x + 2.5, y + 10.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(b.sub, x + 2.5, y + 15.2);
  });

  y += 24;

  // Category Breakdown
  const catTotals = new Map<string, { planned: number; paid: number; count: number }>();
  for (const row of entries) {
    if (row.status === 'skipped') continue;
    const cat = row.category || 'other';
    const cur = catTotals.get(cat) || { planned: 0, paid: 0, count: 0 };
    cur.planned += Number(row.planned_amount || 0);
    if (row.status === 'paid') {
      cur.paid += Number(row.actual_amount ?? row.planned_amount ?? 0);
    }
    cur.count += 1;
    catTotals.set(cat, cur);
  }

  if (catTotals.size > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('CATEGORY BREAKDOWN', margin, y);
    y += 3;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 6.5, 'F');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text('Category', margin + 2.5, y + 4.4);
    doc.text('Items', margin + 72, y + 4.4, { align: 'right' });
    doc.text('Planned', margin + 112, y + 4.4, { align: 'right' });
    doc.text('Paid', margin + 150, y + 4.4, { align: 'right' });
    doc.text('Share', pageWidth - margin - 2.5, y + 4.4, { align: 'right' });
    y += 6.5;

    const sortedCats = Array.from(catTotals.entries()).sort((a, b) => b[1].planned - a[1].planned);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    for (const [cat, val] of sortedCats) {
      const share = summary.plannedTotal > 0 ? Math.round((val.planned / summary.plannedTotal) * 100) : 0;
      doc.setTextColor(15, 23, 42);
      doc.text(CATEGORY_MAP[cat] || cat, margin + 2.5, y + 4.2);
      doc.text(String(val.count), margin + 72, y + 4.2, { align: 'right' });
      doc.text(formatCurrency(val.planned, currencySymbol), margin + 112, y + 4.2, { align: 'right' });
      doc.setTextColor(6, 95, 70);
      doc.text(formatCurrency(val.paid, currencySymbol), margin + 150, y + 4.2, { align: 'right' });
      doc.setTextColor(100, 116, 139);
      doc.text(`${share}%`, pageWidth - margin - 2.5, y + 4.2, { align: 'right' });
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y + 5.8, pageWidth - margin, y + 5.8);
      y += 5.8;
    }
    y += 6;
  }

  // Detailed Entries Table
  const drawTableHeader = () => {
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    doc.text('Due Date', margin + 2, y + 4.6);
    doc.text('Expense / Vendor', margin + 24, y + 4.6);
    doc.text('Category', margin + 88, y + 4.6);
    doc.text('Planned', margin + 132, y + 4.6, { align: 'right' });
    doc.text('Actual', margin + 160, y + 4.6, { align: 'right' });
    doc.text('Status', pageWidth - margin - 2, y + 4.6, { align: 'right' });
    y += 7;
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('EXPENSE SCHEDULE & PAYMENT STATUS', margin, y);
  y += 3;
  drawTableHeader();

  for (const row of entries) {
    if (y > pageHeight - 38) {
      doc.addPage();
      y = margin;
      drawTableHeader();
    }
    const titleLines = doc.splitTextToSize(
      `${row.title}${row.vendor ? ` (${row.vendor})` : ''}`,
      60
    );
    const rowH = Math.max(7, titleLines.length * 3.8 + 2.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(row.due_date || '-', margin + 2, y + 4.2);

    doc.setTextColor(15, 23, 42);
    doc.text(titleLines, margin + 24, y + 4.2);

    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(CATEGORY_MAP[row.category] || row.category, margin + 88, y + 4.2);
    doc.text(METHOD_MAP[row.payment_method] || row.payment_method || '', margin + 88, y + 7.5);

    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(formatCurrency(row.planned_amount, currencySymbol), margin + 132, y + 4.2, { align: 'right' });

    if (row.actual_amount != null) {
      doc.setTextColor(6, 95, 70);
      doc.text(formatCurrency(row.actual_amount, currencySymbol), margin + 160, y + 4.2, { align: 'right' });
    } else {
      doc.setTextColor(148, 163, 184);
      doc.text('-', margin + 160, y + 4.2, { align: 'right' });
    }

    const statusText = row.status === 'paid' ? 'PAID' : row.status === 'skipped' ? 'SKIPPED' : 'PLANNED';
    if (row.status === 'paid') doc.setTextColor(6, 95, 70);
    else if (row.status === 'skipped') doc.setTextColor(100, 116, 139);
    else doc.setTextColor(180, 83, 9);
    doc.setFont('helvetica', 'bold');
    doc.text(statusText, pageWidth - margin - 2, y + 4.2, { align: 'right' });

    if (row.reference_no) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text(row.reference_no, pageWidth - margin - 2, y + 7.5, { align: 'right' });
    }

    const finalH = Math.max(rowH, row.reference_no || row.payment_method ? 9.5 : 7);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + finalH, pageWidth - margin, y + finalH);
    y += finalH;
  }

  // Signature Footer
  if (y > pageHeight - 36) {
    doc.addPage();
    y = margin;
  }
  y += 10;
  const sigW = contentWidth / 3;
  [preparedBy, checkedBy, approvedBy].forEach((label, idx) => {
    const sx = margin + idx * sigW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, sx + sigW / 2, y, { align: 'center' });
    doc.setDrawColor(203, 213, 225);
    doc.line(sx + 8, y + 16, sx + sigW - 8, y + 16);
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated on ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`,
    margin,
    pageHeight - 8
  );

  return doc.output('blob');
}
