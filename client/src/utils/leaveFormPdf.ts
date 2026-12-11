import { jsPDF, AcroFormCheckBox, AcroFormTextField } from 'jspdf';
import {
  DEFAULT_LEAVE_FORM_TEMPLATE,
  LeaveFormTemplateConfig,
  parseLeaveFormTemplate,
} from '../../../shared/formTemplates';

/**
 * Printable leave application, laid out like the paper form it replaces.
 *
 * The letterhead is passed in from the server (resolved from the companies
 * table) — this file never contains an organisation name, address or number.
 */

export interface LeaveFormLetterhead {
  name: string;
  address: string;
  email: string;
  phone: string;
  regNo: string;
  logoUrl?: string | null;
}

export interface LeaveFormApplication {
  reference_no?: string | null;
  submission_date?: string | null;
  submission_date_display?: string | null;
  full_name?: string | null;
  nik?: string | null;
  department_label?: string | null;
  leave_type_label?: string | null;
  leave_type_other_note?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  total_days?: number | null;
  reason?: string | null;

  applicant_signature?: string | null;
  applicant_signed_at?: string | null;

  admin_clash_checks?: string | null;
  admin_other_reason?: string | null;
  admin_checked_at?: string | null;

  dept_head_issues?: string | null;
  dept_head_decision?: string | null;
  dept_head_decided_at?: string | null;

  management_decision?: string | null;
  management_signature?: string | null;
  management_signed_at?: string | null;

  status?: string | null;
}

export interface LeaveFormHoliday {
  date: string;
  name: string;
  type?: string | null;
}

export interface LeaveFormBalance {
  year: number;
  leave_type_label?: string;
  total_entitled: number;
  used_days: number;
  remaining_before: number;
  requested_days: number;
  remaining_after: number;
  is_deducted?: boolean;
}

export interface LeaveFormOptions {
  application: LeaveFormApplication;
  letterhead: LeaveFormLetterhead;
  adminFlags: readonly string[];
  deptHeadFlags: readonly string[];
  /** Department names shown as checkboxes; defaults to the application's own. */
  departments?: string[];
  /** Leave type names shown as checkboxes; defaults to the application's own. */
  leaveTypes?: string[];
  /** Company/public holidays overlapping the leave period (for day-by-day breakdown). */
  holidays?: LeaveFormHoliday[];
  /** Employee leave quota/balance summary for this leave type. */
  leaveBalance?: LeaveFormBalance | null;
  /** Active UI language: renders strictly in one language ('en' or 'id'). */
  lang?: 'id' | 'en';
  /** Rendered at the bottom of the page. */
  policyNotes?: string[];
  /** Customizable PDF layout/labels template from /api/templates/leave_form. */
  template?: Partial<LeaveFormTemplateConfig> | null;
}

const INDONESIAN_DEFAULT_LABELS: Partial<LeaveFormTemplateConfig> = {
  formTitle: 'FORMULIR PENGAJUAN CUTI',
  referenceLabel: 'No. Referensi:',
  dateLabel: 'Tanggal:',
  applicantNameLabel: 'Nama Pemohon:',
  leaveFromLabel: 'Tanggal Cuti Dari:',
  leaveToLabel: 'Sampai:',
  departmentLabel: 'Departemen:',
  leaveTypeLabel: 'Jenis Cuti:',
  reasonLabel: 'Alasan:',
  applicantSignatureLabel: 'Tanda Tangan Pemohon:',
  adminSectionTitle: 'Untuk Administrasi / Persetujuan',
  adminCheckHeading: 'Pemeriksaan Administrasi',
  adminCheckPrompt: 'Centang jika terdapat bentrok jadwal dengan rekan kerja:',
  adminCheckedDateLabel: 'Diperiksa oleh Administrator pada:',
  deptHeadHeading: 'Kepala Departemen',
  deptHeadPrompt: 'Mohon periksa jika terdapat kendala berikut:',
  approvedLabel: 'Disetujui',
  notApprovedLabel: 'Tidak Disetujui',
  managementHeading: 'Manajemen',
  managementSignatureLabel: 'Tanda Tangan Manajemen:',
  notesHeading: 'Catatan:',
};

function localizeTemplate(
  tpl: LeaveFormTemplateConfig,
  lang: 'id' | 'en'
): LeaveFormTemplateConfig {
  if (lang !== 'id') return tpl;
  const localized: LeaveFormTemplateConfig = { ...tpl };
  (Object.keys(INDONESIAN_DEFAULT_LABELS) as Array<keyof LeaveFormTemplateConfig>).forEach((key) => {
    const idFallback = INDONESIAN_DEFAULT_LABELS[key];
    if (typeof idFallback === 'string' && localized[key] === DEFAULT_LEAVE_FORM_TEMPLATE[key]) {
      (localized as any)[key] = idFallback;
    }
  });
  return localized;
}

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = (hex || '#141414').replace(/^#/, '');
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) return [20, 20, 20];
  return [
    parseInt(cleaned.slice(0, 2), 16),
    parseInt(cleaned.slice(2, 4), 16),
    parseInt(cleaned.slice(4, 6), 16),
  ];
}

function sanitizeFieldId(prefix: string, label: string, seq: { n: number }): string {
  seq.n += 1;
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return `${prefix}_${seq.n}${slug ? `_${slug}` : ''}`;
}

const patchedAcroFormDocs = new WeakSet<jsPDF>();

/**
 * Ensures the PDF's root /AcroForm dictionary includes standard /DR (Helvetica
 * font), /DA, and /NeedAppearances true so text fields are editable in Chrome,
 * Edge, Acrobat, Preview, and mobile PDF viewers.
 */
function ensureAcroFormResources(doc: jsPDF) {
  if (patchedAcroFormDocs.has(doc)) return;
  const root = (doc.internal as any)?.acroformPlugin?.acroFormDictionaryRoot;
  if (!root || typeof root.getKeyValueListForStream !== 'function') return;
  patchedAcroFormDocs.add(doc);
  const orig = root.getKeyValueListForStream.bind(root);
  root.getKeyValueListForStream = () => {
    const entries: Array<{ key: string; value: string }> = orig();
    const keys = new Set(entries.map((e) => e.key));
    if (!keys.has('NeedAppearances')) {
      entries.push({ key: 'NeedAppearances', value: 'true' });
    }
    if (!keys.has('DA')) {
      entries.push({ key: 'DA', value: '(/Helv 8 Tf 0.08 g)' });
    }
    if (!keys.has('DR')) {
      entries.push({
        key: 'DR',
        value:
          '<< /Font << /Helv << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> >> >>',
      });
    }
    return entries;
  };
}

function addFillableTextField(
  doc: jsPDF,
  opts: {
    fieldName: string;
    x: number;
    y: number;
    width: number;
    height: number;
    value?: string | null;
    fontSize?: number;
    textAlign?: 'left' | 'center' | 'right';
    maxLength?: number;
    multiline?: boolean;
  }
) {
  const fontSize = opts.fontSize ?? 7.5;
  const field = new AcroFormTextField();
  field.fieldName = opts.fieldName;
  field.x = opts.x;
  field.y = opts.y;
  field.width = opts.width;
  field.height = opts.height;
  field.value = opts.value ? String(opts.value) : '';
  field.defaultValue = field.value;
  field.fontName = 'helvetica';
  field.fontStyle = 'normal';
  field.fontSize = fontSize;
  field.maxFontSize = fontSize;
  field.color = '#141414';
  field.readOnly = false;
  field.showWhenPrinted = true;
  if (opts.textAlign) field.textAlign = opts.textAlign;
  if (opts.maxLength) field.maxLength = opts.maxLength;
  if (opts.multiline) field.multiline = true;

  // jsPDF suppresses /DA on AcroFormTextField, which prevents PDF viewers from
  // activating text editing on /FT /Tx widgets. Inject a valid /DA explicitly.
  const anyField = field as any;
  if (typeof anyField.getKeyValueListForStream === 'function') {
    const orig = anyField.getKeyValueListForStream.bind(field);
    anyField.getKeyValueListForStream = () => {
      const entries: Array<{ key: string; value: string }> = orig();
      if (!entries.some((e) => e.key === 'DA')) {
        entries.push({ key: 'DA', value: `(/Helv ${fontSize} Tf 0.08 g)` });
      }
      return entries;
    };
  }

  doc.addField(field);
  ensureAcroFormResources(doc);
}

/**
 * Draws one checkbox and its label, advancing across the line.
 * When `interactive` is true, attaches a tickable AcroFormCheckBox (used in the
 * Administrative / Approval section). When false, draws a static vector box +
 * tick so applicant-submitted values stay locked.
 */
function drawCheckItem(
  doc: jsPDF,
  x: number,
  y: number,
  label: string,
  checked: boolean,
  fieldName?: string,
  interactive = false
): number {
  const boxSize = 2.8;
  const boxY = y - 2.2;

  doc.setDrawColor(checked ? 40 : 120, checked ? 40 : 120, checked ? 40 : 120);
  doc.setLineWidth(checked && !interactive ? 0.35 : 0.22);
  doc.rect(x, boxY, boxSize, boxSize);

  if (interactive && fieldName) {
    const cb = new AcroFormCheckBox();
    cb.fieldName = fieldName;
    cb.x = x;
    cb.y = boxY;
    cb.width = boxSize;
    cb.height = boxSize;
    const state = checked ? 'On' : 'Off';
    cb.appearanceState = state;
    cb.value = state;
    cb.defaultValue = state;
    cb.caption = '4'; // ZapfDingbats checkmark
    cb.showWhenPrinted = true;

    // jsPDF omits `/Off` from `/AP /N` by default and leaves `/V /On`, causing
    // mobile/WhatsApp PDF viewers to render every unchecked box as checked.
    const ap = (cb as any).appearanceStreamContent;
    if (ap?.N && ap?.D?.Off) {
      const baseOff = ap.D.Off;
      (cb as any).appearanceStreamContent = {
        ...ap,
        N: {
          ...ap.N,
          Off: (formObj: any) => {
            const empty = baseOff(formObj);
            empty.stream = '';
            return empty;
          },
        },
      };
    }

    doc.addField(cb);
    ensureAcroFormResources(doc);
  } else if (checked) {
    // Static crisp vector tick for locked applicant-submitted selections.
    doc.setLineWidth(0.45);
    doc.line(x + 0.55, y - 0.9, x + 1.15, y - 0.3);
    doc.line(x + 1.15, y - 0.3, x + 2.2, y - 1.75);
  }

  doc.setFont('helvetica', checked ? 'bold' : 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(checked ? 20 : 80, checked ? 20 : 80, checked ? 20 : 80);
  doc.text(label, x + boxSize + 1.4, y);

  return x + boxSize + 1.4 + doc.getTextWidth(label);
}

/**
 * Lays out a wrapped list of static (non-editable) checkbox options for
 * applicant-submitted fields and returns the y of the last line drawn.
 */
function drawOptionLines(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  options: readonly string[],
  selected: string | null | undefined
): number {
  let cursorX = x;
  let cursorY = y;

  options.forEach((option) => {
    const checked = option === selected;
    doc.setFont('helvetica', checked ? 'bold' : 'normal');
    doc.setFontSize(7.2);
    const needed = 2.8 + 1.4 + doc.getTextWidth(option);

    if (cursorX > x && cursorX + needed > x + width) {
      cursorX = x;
      cursorY += 4.5;
    }

    const next = drawCheckItem(doc, cursorX, cursorY, option, checked, undefined, false);
    cursorX = next + 4.2;
  });

  return cursorY;
}

/** Draws one full-width row of interactive checkbox options for approval sections. */
function drawCheckboxRow(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  options: readonly string[],
  selected: readonly string[],
  fieldPrefix: string,
  seq: { n: number }
) {
  let cursorX = x;
  let cursorY = y;

  options.forEach((option) => {
    const checked = selected.includes(option);
    doc.setFont('helvetica', checked ? 'bold' : 'normal');
    doc.setFontSize(7.2);
    const needed = 2.8 + 1.4 + doc.getTextWidth(option);

    if (cursorX > x && cursorX + needed > x + width) {
      cursorX = x;
      cursorY += 4.6;
    }

    const fieldName = sanitizeFieldId(fieldPrefix, option, seq);
    const next = drawCheckItem(doc, cursorX, cursorY, option, checked, fieldName, true);
    cursorX = next + 4.2;
  });

  return cursorY;
}

function parseFlagList(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function formatDDMMYY(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value.length <= 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getUTCDate())} ${pad(date.getUTCMonth() + 1)} ${String(date.getUTCFullYear()).slice(-2)}`;
}

/** Draws DD MM YY boxes (static when `interactive` is false, fillable when true). */
function drawDateBoxes(
  doc: jsPDF,
  x: number,
  y: number,
  label: string,
  iso: string | null | undefined,
  fieldPrefix?: string,
  interactive = false
) {
  const parts = formatDDMMYY(iso).split(' ').filter(Boolean);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(60, 60, 60);
  doc.text(label, x, y);

  const startX = x + doc.getTextWidth(label) + 2;
  ['DD', 'MM', 'YY'].forEach((hint, index) => {
    const boxX = startX + index * 8;
    const boxY = y - 3.6;
    doc.setDrawColor(140, 140, 140);
    doc.setLineWidth(0.2);
    doc.rect(boxX, boxY, 6.6, 5);

    if (interactive && fieldPrefix) {
      addFillableTextField(doc, {
        fieldName: `${fieldPrefix}_${hint.toLowerCase()}`,
        x: boxX + 0.3,
        y: boxY + 0.3,
        width: 6.0,
        height: 4.4,
        value: parts[index] || '',
        fontSize: 7.5,
        textAlign: 'center',
        maxLength: 2,
      });
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(20, 20, 20);
      doc.text(parts[index] || '', boxX + 3.3, y, { align: 'center' });
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(4.6);
    doc.setTextColor(150, 150, 150);
    doc.text(hint, boxX + 3.3, y + 2.4, { align: 'center' });
  });
}

export async function generateLeaveFormPdf(options: LeaveFormOptions): Promise<void> {
  const { application: app, letterhead } = options;
  const lang: 'id' | 'en' = options.lang === 'id' ? 'id' : 'en';
  const isId = lang === 'id';
  const rawTpl = options.template ? parseLeaveFormTemplate(options.template as any) : DEFAULT_LEAVE_FORM_TEMPLATE;
  const tpl = localizeTemplate(rawTpl, lang);
  const [ar, ag, ab] = hexToRgb(tpl.accentColor);
  const doc = new jsPDF({ unit: 'mm', format: tpl.paperSize });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const fieldSeq = { n: 0 };
  let y = margin;

  /* ---------- letterhead ---------- */
  if (tpl.showLogo && letterhead.logoUrl) {
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = letterhead.logoUrl as string;
      });
      const maxHeight = 14;
      const ratio = image.width / image.height;
      doc.addImage(image, 'PNG', pageWidth - margin - maxHeight * ratio, y, maxHeight * ratio, maxHeight);
    } catch {
      // A missing logo must never stop the form from printing.
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(ar, ag, ab);
  doc.text(letterhead.name || ' ', margin, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(90, 90, 90);
  let headerY = y + 9.5;
  if (letterhead.address) {
    doc.text(letterhead.address, margin, headerY);
    headerY += 3.6;
  }
  const contact = [letterhead.email, letterhead.phone].filter(Boolean).join('  |  ');
  if (contact) {
    doc.text(contact, margin, headerY);
    headerY += 3.6;
  }
  if (tpl.showRegNo && letterhead.regNo) {
    doc.text(`Reg. No.: ${letterhead.regNo}`, margin, headerY);
    headerY += 3.6;
  }

  y = Math.max(headerY, 24) + 2;

  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(ar, ag, ab);
  doc.text(tpl.formTitle, pageWidth / 2, y, { align: 'center' });
  y += 7;

  /* ---------- reference / date (locked) ---------- */
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(30, 30, 30);
  doc.text(`${tpl.referenceLabel} ${app.reference_no || '-'}`, margin, y);
  drawDateBoxes(
    doc,
    pageWidth - margin - 55,
    y,
    tpl.dateLabel,
    app.submission_date || app.submission_date_display
  );
  y += 7;

  /* ---------- applicant (locked / non-editable) ---------- */
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.2);
  doc.line(margin, y - 3, pageWidth - margin, y - 3);

  const nameLine = `${tpl.applicantNameLabel} ${app.full_name || '-'}${app.nik ? `   (${app.nik})` : ''}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 30, 30);
  doc.text(nameLine, margin, y + 1);
  y += 7;

  drawDateBoxes(doc, margin, y + 1, tpl.leaveFromLabel, app.start_date);
  drawDateBoxes(doc, margin + 70, y + 1, tpl.leaveToLabel, app.end_date);
  y += 8;

  /* ---------- department (locked) ---------- */
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(40, 40, 40);
  if (tpl.departmentDisplay === 'text') {
    doc.text(`${tpl.departmentLabel} ${app.department_label || '-'}`, margin, y);
    y += 6;
  } else {
    doc.text(tpl.departmentLabel, margin, y);
    const departments = options.departments?.length
      ? options.departments
      : ([app.department_label].filter(Boolean) as string[]);
    y = drawOptionLines(doc, margin, y + 4.2, pageWidth - margin * 2, departments, app.department_label);
    y += 4;
  }

  /* ---------- leave type (locked) ---------- */
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(40, 40, 40);
  if (tpl.leaveTypeDisplay === 'text') {
    doc.text(`${tpl.leaveTypeLabel} ${app.leave_type_label || '-'}`, margin, y);
    y += 5;
  } else {
    doc.text(tpl.leaveTypeLabel, margin, y);
    const leaveTypes = options.leaveTypes?.length
      ? options.leaveTypes
      : ([app.leave_type_label].filter(Boolean) as string[]);
    y = drawOptionLines(doc, margin, y + 4.2, pageWidth - margin * 2, leaveTypes, app.leave_type_label);
    y += 3;
  }

  if (app.leave_type_other_note) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.2);
    doc.setTextColor(90, 90, 90);
    doc.text(`${isId ? 'Lainnya' : 'Others'}: ${app.leave_type_other_note}`, margin, y + 2);
    y += 5;
  }

  if (app.reason) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(70, 70, 70);
    const reason = doc.splitTextToSize(`${tpl.reasonLabel} ${app.reason}`, contentWidth);
    doc.text(reason, margin, y + 3);
    y += reason.length * 3.6 + 2;
  }

  /* ---------- leave balance summary strip (single language) ---------- */
  if (options.leaveBalance) {
    const bal = options.leaveBalance;
    const fmtDays = (n: number) => {
      const rounded = Number.isInteger(n) ? String(n) : n.toFixed(1);
      return isId ? `${rounded} hari` : `${rounded}d`;
    };

    y += 2;
    doc.setFillColor(244, 247, 250);
    doc.setDrawColor(206, 214, 224);
    doc.setLineWidth(0.2);
    doc.rect(margin, y, contentWidth, 6.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(35, 35, 35);
    const balTitle = isId
      ? `Saldo Cuti (${bal.year}):`
      : `Leave Balance (${bal.year}):`;
    doc.text(balTitle, margin + 2, y + 4.1);

    const remainingAfter = bal.remaining_after;
    const isNegative = remainingAfter < 0;
    const afterLabel = isId
      ? `${bal.is_deducted ? 'Sisa Saldo' : 'Sisa Setelahnya'}: ${fmtDays(remainingAfter)}`
      : `${bal.is_deducted ? 'Remaining' : 'After Request'}: ${fmtDays(remainingAfter)}`;

    const prefixSummary = isId
      ? `Kuota: ${fmtDays(bal.total_entitled)}  |  Terpakai: ${fmtDays(bal.used_days)}  |  ${
          bal.is_deducted
            ? `Pengajuan Ini: ${fmtDays(bal.requested_days)}`
            : `Saat Ini: ${fmtDays(bal.remaining_before)}  |  Pengajuan Ini: -${fmtDays(bal.requested_days)}`
        }  |  `
      : `Quota: ${fmtDays(bal.total_entitled)}  |  Used: ${fmtDays(bal.used_days)}  |  ${
          bal.is_deducted
            ? `This Request: ${fmtDays(bal.requested_days)}`
            : `Current: ${fmtDays(bal.remaining_before)}  |  This Request: -${fmtDays(bal.requested_days)}`
        }  |  `;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    const afterW = doc.getTextWidth(afterLabel);
    doc.setTextColor(isNegative ? 185 : 15, isNegative ? 28 : 118, isNegative ? 28 : 110);
    doc.text(afterLabel, pageWidth - margin - 2, y + 4.1, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(60, 60, 60);
    doc.text(prefixSummary, pageWidth - margin - 2 - afterW, y + 4.1, { align: 'right' });

    y += 6.2;
  }

  /* ---------- leave period & day-off breakdown table (single language) ---------- */
  if (app.start_date && app.end_date) {
    const start = new Date(`${String(app.start_date).slice(0, 10)}T00:00:00Z`);
    const end = new Date(`${String(app.end_date).slice(0, 10)}T00:00:00Z`);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
      const holidayMap = new Map<string, LeaveFormHoliday>();
      for (const h of options.holidays || []) {
        const key = String(h.date || '').slice(0, 10);
        if (key && !holidayMap.has(key)) holidayMap.set(key, h);
      }

      const dayNames = isId
        ? ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
        : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const monthNames = isId
        ? ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
        : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

      interface DayRow {
        dateLabel: string;
        dayLabel: string;
        kind: 'work' | 'weekend' | 'holiday';
        statusText: string;
      }

      const rows: DayRow[] = [];
      let workCount = 0;
      let weekendCount = 0;
      let holidayCount = 0;
      const matchedHolidays: LeaveFormHoliday[] = [];

      for (const cur = new Date(start); cur <= end; cur.setUTCDate(cur.getUTCDate() + 1)) {
        const iso = cur.toISOString().slice(0, 10);
        const dow = cur.getUTCDay();
        const dd = String(cur.getUTCDate()).padStart(2, '0');
        const mm = monthNames[cur.getUTCMonth()];
        const yy = String(cur.getUTCFullYear());
        const dateLabel = `${dd} ${mm} ${yy}`;
        const dayLabel = dayNames[dow];

        if (dow === 0 || dow === 6) {
          weekendCount++;
          rows.push({
            dateLabel,
            dayLabel,
            kind: 'weekend',
            statusText: isId ? 'Akhir Pekan (Libur)' : 'Weekend (Off)',
          });
        } else if (holidayMap.has(iso)) {
          const hol = holidayMap.get(iso)!;
          holidayCount++;
          matchedHolidays.push(hol);
          rows.push({
            dateLabel,
            dayLabel,
            kind: 'holiday',
            statusText: isId ? `Hari Libur: ${hol.name}` : `Holiday: ${hol.name}`,
          });
        } else {
          workCount++;
          rows.push({
            dateLabel,
            dayLabel,
            kind: 'work',
            statusText: isId ? 'Hari Kerja' : 'Working Day',
          });
        }
      }

      const deductedDays = Number(app.total_days || workCount);
      y += 2;

      // Summary bar
      doc.setFillColor(246, 248, 250);
      doc.setDrawColor(210, 214, 220);
      doc.setLineWidth(0.2);
      doc.rect(margin, y, contentWidth, 6, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(35, 35, 35);
      doc.text(isId ? 'Rincian Hari:' : 'Leave Breakdown:', margin + 2, y + 4);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(60, 60, 60);
      const summaryText = isId
        ? `Total: ${rows.length} hari  |  Hari Kerja: ${deductedDays} hari  |  Akhir Pekan: ${weekendCount} hari  |  Hari Libur: ${holidayCount} hari`
        : `Total: ${rows.length}d  |  Working: ${deductedDays}d  |  Weekend: ${weekendCount}d  |  Holiday: ${holidayCount}d`;
      doc.text(summaryText, pageWidth - margin - 2, y + 4, { align: 'right' });
      y += 6;

      // Compact 2-column day-by-day table for ranges <= 16 days
      if (rows.length <= 16) {
        const half = Math.ceil(rows.length / 2);
        const colW = contentWidth / 2;
        const rowH = 4.4;

        // Sub-header row for both halves
        doc.setFillColor(238, 241, 245);
        doc.setDrawColor(210, 214, 220);
        doc.rect(margin, y, contentWidth, rowH, 'FD');
        if (rows.length > 1) {
          doc.line(margin + colW, y, margin + colW, y + rowH);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.9);
        doc.setTextColor(60, 60, 60);
        const colsToDraw = rows.length > 1 ? [0, 1] : [0];
        for (const cIdx of colsToDraw) {
          const cx = margin + cIdx * colW;
          doc.text(isId ? 'Tanggal' : 'Date', cx + 1.5, y + 3.1);
          doc.text(isId ? 'Hari' : 'Day', cx + 21, y + 3.1);
          doc.text(isId ? 'Keterangan' : 'Status', cx + 32, y + 3.1);
        }
        y += rowH;

        for (let r = 0; r < half; r++) {
          const leftRow = rows[r];
          const rightRow = rows[r + half];

          doc.setDrawColor(224, 227, 232);
          doc.setLineWidth(0.15);
          doc.rect(margin, y, contentWidth, rowH);
          if (rows.length > 1) {
            doc.line(margin + colW, y, margin + colW, y + rowH);
          }

          const drawCell = (item: DayRow | undefined, cx: number) => {
            if (!item) return;
            if (item.kind === 'weekend') {
              doc.setFillColor(248, 249, 251);
              doc.rect(cx + 0.1, y + 0.1, colW - 0.2, rowH - 0.2, 'F');
            } else if (item.kind === 'holiday') {
              doc.setFillColor(254, 247, 237);
              doc.rect(cx + 0.1, y + 0.1, colW - 0.2, rowH - 0.2, 'F');
            }

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(5.8);
            doc.setTextColor(35, 35, 35);
            doc.text(item.dateLabel, cx + 1.5, y + 3.1);

            doc.setTextColor(95, 95, 95);
            doc.text(item.dayLabel, cx + 21, y + 3.1);

            if (item.kind === 'holiday') {
              doc.setFont('helvetica', 'bold');
              doc.setTextColor(180, 83, 9);
            } else if (item.kind === 'weekend') {
              doc.setFont('helvetica', 'italic');
              doc.setTextColor(115, 115, 115);
            } else {
              doc.setFont('helvetica', 'normal');
              doc.setTextColor(30, 30, 30);
            }
            const maxStatusW = colW - 33.5;
            const clipped = doc.splitTextToSize(item.statusText, maxStatusW)[0] || item.statusText;
            doc.text(clipped, cx + 32, y + 3.1);
          };

          drawCell(leftRow, margin);
          if (rows.length > 1) {
            drawCell(rightRow, margin + colW);
          }
          y += rowH;
        }
      } else if (matchedHolidays.length > 0) {
        // For long ranges (>16 days), list excluded holidays compactly
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(6.2);
        doc.setTextColor(90, 90, 90);
        const holText = matchedHolidays.map((h) => `${h.date} (${h.name})`).join(', ');
        const holLines = doc.splitTextToSize(
          `${isId ? 'Hari Libur Dikecualikan' : 'Excluded Holidays'}: ${holText}`,
          contentWidth - 4
        );
        doc.text(holLines, margin + 2, y + 3.5);
        y += holLines.length * 3.2 + 2;
      }

      y += 2;
    }
  }

  /* ---------- signature ---------- */
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(120, 120, 120);
  doc.text(tpl.applicantSignatureLabel, margin, y);

  if (app.applicant_signature) {
    try {
      doc.addImage(app.applicant_signature, 'PNG', margin + 38, y - 9, 40, 15);
    } catch {
      // Ignore an unreadable signature rather than failing the export.
    }
  }
  doc.setDrawColor(160, 160, 160);
  doc.setLineWidth(0.2);
  doc.line(margin + 38, y + 7, margin + 78, y + 7);
  y += 14;

  /* ---------- section 2 header ---------- */
  if (tpl.showAdminCheck || tpl.showDeptHead || tpl.showManagement) {
    y += 2;
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(ar, ag, ab);
    doc.text(tpl.adminSectionTitle, margin, y);
    y += 5.5;
  }

  /* ---------- stage 2 ---------- */
  if (tpl.showAdminCheck) {
    doc.setFontSize(7.4);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(40, 40, 40);
    doc.text(tpl.adminCheckHeading, margin, y);
    y += 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(90, 90, 90);
    doc.text(tpl.adminCheckPrompt, margin, y);
    y += 4;

    const adminFlags = options.adminFlags?.length ? options.adminFlags : tpl.adminClashFlags;
    const adminSelected = parseFlagList(app.admin_clash_checks);
    y = drawCheckboxRow(doc, margin, y, contentWidth, adminFlags, adminSelected, 'admin_flag', fieldSeq);
    y += 4;

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(90, 90, 90);
    const adminOtherLbl = `${isId ? 'Alasan lainnya' : 'Other reason'}:`;
    doc.text(adminOtherLbl, margin, y);
    const adminOtherW = doc.getTextWidth(adminOtherLbl) + 2;
    doc.setDrawColor(210, 214, 220);
    doc.setLineWidth(0.18);
    doc.line(margin + adminOtherW, y + 1, pageWidth - margin, y + 1);
    addFillableTextField(doc, {
      fieldName: 'admin_other_reason',
      x: margin + adminOtherW,
      y: y - 3.2,
      width: contentWidth - adminOtherW,
      height: 4.0,
      value: app.admin_other_reason || '',
      fontSize: 7,
    });
    y += 4.8;

    drawDateBoxes(doc, margin, y + 1, tpl.adminCheckedDateLabel, app.admin_checked_at, 'admin_checked_date', true);
    y += 8;
  }

  /* ---------- stage 3 ---------- */
  if (tpl.showDeptHead) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(40, 40, 40);
    doc.text(tpl.deptHeadHeading, margin, y);
    y += 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(90, 90, 90);
    doc.text(tpl.deptHeadPrompt, margin, y);
    y += 4;

    const deptFlags = options.deptHeadFlags?.length ? options.deptHeadFlags : tpl.deptHeadFlags;
    const headSelected = parseFlagList(app.dept_head_issues);
    y = drawCheckboxRow(doc, margin, y, contentWidth, deptFlags, headSelected, 'dept_flag', fieldSeq);
    y += 4;

    const decisionRendered = String(app.dept_head_decision || '').toUpperCase();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    const decisionX =
      drawCheckItem(doc, margin, y, tpl.approvedLabel, decisionRendered === 'APPROVED', 'dept_head_approved', true) + 8;
    drawCheckItem(
      doc,
      decisionX,
      y,
      tpl.notApprovedLabel,
      decisionRendered === 'NOT_APPROVED',
      'dept_head_not_approved',
      true
    );

    drawDateBoxes(doc, pageWidth - margin - 52, y, tpl.dateLabel, app.dept_head_decided_at, 'dept_head_date', true);
    y += 9;
  }

  /* ---------- stage 4 ---------- */
  if (tpl.showManagement) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(40, 40, 40);
    doc.text(tpl.managementHeading, margin, y);
    y += 4;

    const mgmt = String(app.management_decision || '').toUpperCase();
    const mgmtX =
      drawCheckItem(doc, margin, y, tpl.approvedLabel, mgmt === 'APPROVED', 'management_approved', true) + 8;
    drawCheckItem(
      doc,
      mgmtX,
      y,
      tpl.notApprovedLabel,
      mgmt === 'NOT_APPROVED',
      'management_not_approved',
      true
    );
    y += 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(120, 120, 120);
    doc.text(tpl.managementSignatureLabel, margin, y);

    if (app.management_signature) {
      try {
        doc.addImage(app.management_signature, 'PNG', margin + 38, y - 9, 40, 15);
      } catch {
        // Same tolerance as the applicant signature.
      }
    } else {
      addFillableTextField(doc, {
        fieldName: 'management_signature_text',
        x: margin + 38,
        y: y - 1,
        width: 40,
        height: 7.5,
        value: '',
        fontSize: 8,
      });
    }
    doc.setDrawColor(160, 160, 160);
    doc.line(margin + 38, y + 7, margin + 78, y + 7);

    drawDateBoxes(doc, pageWidth - margin - 52, y, tpl.dateLabel, app.management_signed_at, 'management_date', true);
    y += 14;
  }

  /* ---------- policy notes ---------- */
  const notes = options.policyNotes !== undefined ? options.policyNotes : tpl.policyNotes;
  if (notes.length > 0) {
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(margin, y, pageWidth - margin, y);
    y += 4;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(60, 60, 60);
    doc.text(tpl.notesHeading, margin, y);
    y += 3.4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(90, 90, 90);
    notes.forEach((note, index) => {
      const lines = doc.splitTextToSize(`${index + 1}. ${note}`, contentWidth);
      // Guard against overflowing the page.
      if (y + lines.length * 2.8 > doc.internal.pageSize.getHeight() - margin) return;
      doc.text(lines, margin, y);
      y += lines.length * 2.8 + 0.8;
    });
  }

  const reference = String(app.reference_no || 'LEAVE').replace(/[^a-zA-Z0-9_-]/g, '');
  doc.save(`Leave_Application_${reference}.pdf`);
}

export async function previewSampleLeaveFormPdf(
  template: LeaveFormTemplateConfig,
  letterhead: LeaveFormLetterhead,
  departments: string[] = ['Operations', 'Engineering', 'Finance', 'Human Resources'],
  leaveTypes: string[] = ['Annual Leave', 'Medical Leave', 'Unpaid Leave']
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  await generateLeaveFormPdf({
    application: {
      reference_no: 'LV-2026-SAMPLE',
      submission_date: today,
      full_name: 'Budi Santoso',
      nik: 'EMP001',
      department_label: departments[0] || 'Operations',
      leave_type_label: leaveTypes[0] || 'Annual Leave',
      start_date: today,
      end_date: today,
      total_days: 1,
      reason: 'Sample annual leave request for template layout preview.',
      admin_clash_checks: JSON.stringify(template.adminClashFlags.slice(0, 1)),
      admin_checked_at: today,
      dept_head_issues: JSON.stringify([]),
      dept_head_decision: 'APPROVED',
      dept_head_decided_at: today,
      management_decision: 'APPROVED',
      management_signed_at: today,
      status: 'approved',
    },
    letterhead,
    adminFlags: template.adminClashFlags,
    deptHeadFlags: template.deptHeadFlags,
    departments,
    leaveTypes,
    leaveBalance: {
      year: new Date().getFullYear(),
      leave_type_label: leaveTypes[0] || 'Annual Leave',
      total_entitled: 12,
      used_days: 2,
      remaining_before: 10,
      requested_days: 1,
      remaining_after: 9,
      is_deducted: false,
    },
    template,
    policyNotes: template.policyNotes,
  });
}
