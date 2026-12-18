import XLSX from 'xlsx-js-style';

export interface PettyCashLedgerEntry {
  date: string; // YYYY-MM-DD
  invoice: string;
  description: string;
  accountCode: string;
  debit: number;
  credit: number;
}

export interface PettyCashLedgerWorkbookOptions {
  companyName: string;
  month: string; // YYYY-MM
  openingBalance: number;
  entries: PettyCashLedgerEntry[];
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatMonthShortYear(month: string): string {
  const m = month.match(/^(\d{4})-(\d{2})$/);
  if (!m) return month;
  const idx = parseInt(m[2], 10) - 1;
  return `${MONTH_SHORT[idx] || m[2]} ${m[1]}`;
}

export function formatLedgerDate(iso: string): string {
  const clean = String(iso || '').slice(0, 10);
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return clean;
  const idx = parseInt(m[2], 10) - 1;
  return `${m[3]} ${MONTH_SHORT[idx] || m[2]} ${m[1]}`;
}

const CATEGORY_ACCOUNT_LABELS: Record<string, string> = {
  transport: 'Transport',
  meals: 'Meals & Catering',
  office_supplies: 'Office Supplies',
  utilities: 'Utilities',
  maintenance: 'Repairs & Maintenance',
  travel: 'Business Travel',
  other: 'Other',
};

export function mapPettyCashAccountCode(category?: string | null): string {
  const key = String(category || '').trim().toLowerCase();
  return CATEGORY_ACCOUNT_LABELS[key] || (category ? String(category).trim() : 'Other');
}

const BORDER_THIN = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const BORDER_TOTAL = {
  top: { style: 'medium', color: { rgb: '1E293B' } },
  bottom: { style: 'double', color: { rgb: '1E293B' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const NUM_FMT = '#,##0.00;(#,##0.00);"-"';

export function buildPettyCashLedgerWorkbook(opts: PettyCashLedgerWorkbookOptions): {
  bytes: Uint8Array;
  filename: string;
} {
  const monthLabel = formatMonthShortYear(opts.month);
  const firstDayLabel = `01 ${monthLabel}`;
  const companyTitle = (opts.companyName || 'Company').trim();

  const ws: XLSX.WorkSheet = {};

  // Row 1: Company Name
  ws['A1'] = {
    v: companyTitle,
    t: 's',
    s: { font: { name: 'Calibri', sz: 13, bold: true, color: { rgb: '0F172A' } } },
  };

  // Row 2: Subtitle ("Petty Cash as at Oct 2026")
  ws['A2'] = {
    v: `Petty Cash as at ${monthLabel}`,
    t: 's',
    s: { font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '334155' } } },
  };

  // Row 3: Table headers matching the exact template columns A..G
  const headers = [
    'Date',
    'Invoice',
    'Description',
    'Account code',
    'Debit Amount',
    'Credit Amount',
    'Balance (Amount)',
  ];
  headers.forEach((label, cIdx) => {
    const addr = XLSX.utils.encode_cell({ r: 2, c: cIdx });
    ws[addr] = {
      v: label,
      t: 's',
      s: {
        font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '0F172A' } },
        fill: { fgColor: { rgb: 'E2E8F0' } },
        alignment: { horizontal: cIdx >= 4 ? 'right' : 'left', vertical: 'center' },
        border: BORDER_THIN,
      },
    };
  });

  // Row 4: Opening Balance
  const openingStyleLeft = {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '1E293B' } },
    fill: { fgColor: { rgb: 'F8FAFC' } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  };
  const openingStyleNum = {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '1E293B' } },
    fill: { fgColor: { rgb: 'F8FAFC' } },
    alignment: { horizontal: 'right', vertical: 'center' },
    numFmt: NUM_FMT,
    border: BORDER_THIN,
  };

  ws['A4'] = { v: firstDayLabel, t: 's', s: openingStyleLeft };
  ws['B4'] = { v: '', t: 's', s: openingStyleLeft };
  ws['C4'] = { v: `Opening Balance as at ${firstDayLabel}`, t: 's', s: openingStyleLeft };
  ws['D4'] = { v: '', t: 's', s: openingStyleLeft };
  ws['E4'] = { v: 0, t: 'n', s: openingStyleNum };
  ws['F4'] = { v: 0, t: 'n', s: openingStyleNum };
  ws['G4'] = { v: Number(opts.openingBalance || 0), t: 'n', s: openingStyleNum };

  // Rows 5..N: Chronological entries with live running Balance formula
  const sorted = [...opts.entries].sort((a, b) => a.date.localeCompare(b.date));
  let runningBalance = Number(opts.openingBalance || 0);
  const startDataRow = 5; // 1-indexed Excel row

  const cellTextStyle = {
    font: { name: 'Calibri', sz: 10, color: { rgb: '0F172A' } },
    alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
    border: BORDER_THIN,
  };
  const cellNumStyle = {
    font: { name: 'Calibri', sz: 10, color: { rgb: '0F172A' } },
    alignment: { horizontal: 'right', vertical: 'center' },
    numFmt: NUM_FMT,
    border: BORDER_THIN,
  };

  sorted.forEach((entry, idx) => {
    const excelRow = startDataRow + idx;
    const r = excelRow - 1;
    const debit = Number(entry.debit || 0);
    const credit = Number(entry.credit || 0);
    runningBalance = runningBalance + debit - credit;

    ws[XLSX.utils.encode_cell({ r, c: 0 })] = { v: formatLedgerDate(entry.date), t: 's', s: cellTextStyle };
    ws[XLSX.utils.encode_cell({ r, c: 1 })] = { v: entry.invoice || '', t: 's', s: cellTextStyle };
    ws[XLSX.utils.encode_cell({ r, c: 2 })] = { v: entry.description || '', t: 's', s: cellTextStyle };
    ws[XLSX.utils.encode_cell({ r, c: 3 })] = { v: entry.accountCode || '', t: 's', s: cellTextStyle };
    ws[XLSX.utils.encode_cell({ r, c: 4 })] = { v: debit, t: 'n', s: cellNumStyle };
    ws[XLSX.utils.encode_cell({ r, c: 5 })] = { v: credit, t: 'n', s: cellNumStyle };
    ws[XLSX.utils.encode_cell({ r, c: 6 })] = {
      f: `G${excelRow - 1}+E${excelRow}-F${excelRow}`,
      v: runningBalance,
      t: 'n',
      s: cellNumStyle,
    };
  });

  // Closing Balance / Totals Row
  const lastDataRow = sorted.length > 0 ? startDataRow + sorted.length - 1 : 4;
  const totalExcelRow = lastDataRow + 1;
  const tr = totalExcelRow - 1;

  const totalTextStyle = {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '0F172A' } },
    fill: { fgColor: { rgb: 'F1F5F9' } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_TOTAL,
  };
  const totalNumStyle = {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '0F172A' } },
    fill: { fgColor: { rgb: 'F1F5F9' } },
    alignment: { horizontal: 'right', vertical: 'center' },
    numFmt: NUM_FMT,
    border: BORDER_TOTAL,
  };

  ws[XLSX.utils.encode_cell({ r: tr, c: 0 })] = { v: '', t: 's', s: totalTextStyle };
  ws[XLSX.utils.encode_cell({ r: tr, c: 1 })] = { v: '', t: 's', s: totalTextStyle };
  ws[XLSX.utils.encode_cell({ r: tr, c: 2 })] = { v: `Closing Balance as at ${monthLabel}`, t: 's', s: totalTextStyle };
  ws[XLSX.utils.encode_cell({ r: tr, c: 3 })] = { v: '', t: 's', s: totalTextStyle };
  ws[XLSX.utils.encode_cell({ r: tr, c: 4 })] =
    sorted.length > 0
      ? { f: `SUM(E${startDataRow}:E${lastDataRow})`, v: sorted.reduce((s, e) => s + Number(e.debit || 0), 0), t: 'n', s: totalNumStyle }
      : { v: 0, t: 'n', s: totalNumStyle };
  ws[XLSX.utils.encode_cell({ r: tr, c: 5 })] =
    sorted.length > 0
      ? { f: `SUM(F${startDataRow}:F${lastDataRow})`, v: sorted.reduce((s, e) => s + Number(e.credit || 0), 0), t: 'n', s: totalNumStyle }
      : { v: 0, t: 'n', s: totalNumStyle };
  ws[XLSX.utils.encode_cell({ r: tr, c: 6 })] = {
    f: `G${lastDataRow}`,
    v: runningBalance,
    t: 'n',
    s: totalNumStyle,
  };

  ws['!ref'] = `A1:G${totalExcelRow}`;
  ws['!cols'] = [
    { wch: 19 },
    { wch: 26 },
    { wch: 56 },
    { wch: 23 },
    { wch: 19 },
    { wch: 20 },
    { wch: 21 },
  ];
  ws['!rows'] = [{ hpt: 22 }, { hpt: 20 }, { hpt: 22 }, { hpt: 20 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const safeCompany = companyTitle.replace(/[\\/:*?"<>|]+/g, '').trim() || 'Company';
  return {
    bytes: new Uint8Array(out),
    filename: `${safeCompany} Petty Cash as at ${monthLabel}.xlsx`,
  };
}
