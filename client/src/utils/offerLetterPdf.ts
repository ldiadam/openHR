import { jsPDF } from 'jspdf';

/** A single editable block of the letter body. */
export interface OfferLetterBlock {
  /** Optional stable tag so quick-form fields can update matching default blocks. */
  id?: string;
  type: 'heading' | 'para' | 'bullets';
  /** Bold label printed above a paragraph (optional). Unused for headings/bullets. */
  label?: string;
  /** Heading text, paragraph text, or bullet items (one per line). */
  text: string;
}

export interface OfferLetterDetailLine {
  /** Optional stable tag so quick-form fields can sync matching rows. */
  key?: string;
  label: string;
  value: string;
}

/** The whole letter — every visible piece of text and header/footer element is editable. */
export interface OfferLetterDoc {
  showLogo: boolean;
  showCompanyNameNextToLogo?: boolean;
  companyName: string;
  logoUrl?: string | null;
  agreementLabel: string; // e.g. "Acme Agreement No"
  agreementNo: string;
  dateLabel: string;
  offerDate: string;
  detailLines: OfferLetterDetailLine[];
  blocks: OfferLetterBlock[];
  agreementHeading: string;
  confirmText: string;
  signLeftLabel: string;
  signRightLabel: string;
}

/** Basic inputs used to generate the default letter. */
export interface OfferLetterData {
  companyName: string;
  logoUrl?: string | null;
  hasCustomDocumentLogo?: boolean;
  agreementNo: string;
  offerDate: string;
  candidateName: string;
  icNumber: string;
  address: string;
  jobTitle: string;
  startDate: string;
  monthlySalary: number;
  workingHours: string;
  jobScope: string[];
  extraNotes?: string;
}

const h = (text: string, id?: string): OfferLetterBlock => ({ id, type: 'heading', text });
const p = (text: string, label?: string, id?: string): OfferLetterBlock => ({ id, type: 'para', text, label });
const b = (items: string[], id?: string): OfferLetterBlock => ({ id, type: 'bullets', text: items.join('\n') });

function formatSalaryLine(monthlySalary: number): string {
  const salary = Number(monthlySalary || 0).toLocaleString('id-ID');
  return `Your current Monthly salary is IDR ${salary}.`;
}

function formatHoursLine(workingHours: string): string {
  return `Official working hours is, ${workingHours || 'Monday to Friday: 08:30 to 17:30 hour'}.`;
}

function normalizeScope(jobScope: string[], jobTitle: string): string[] {
  return jobScope.length
    ? jobScope
    : [`Perform ${jobTitle || 'assigned'} duties and operational responsibilities assigned by management.`];
}

/** Builds the default (fully editable) letter from basic inputs. */
export function buildDefaultOfferLetter(data: OfferLetterData): OfferLetterDoc {
  const scope = normalizeScope(data.jobScope, data.jobTitle);

  const blocks: OfferLetterBlock[] = [
    h('Job Scope and Work Responsibility'),
    p('Your responsibilities shall include but not be limited to the following:'),
    b(scope, 'job_scope_bullets'),
    p('The Company shall have the right to change and/or introduce new assignments and duties at any time it sees fit.'),

    h('Salary and Bonus'),
    p(formatSalaryLine(data.monthlySalary), 'Monthly Salary', 'salary'),
    ...(data.extraNotes ? [p(data.extraNotes, 'Additional Terms / Benefits', 'extra_notes')] : []),

    h('Working Hours'),
    p(formatHoursLine(data.workingHours), 'Official Working Hour', 'working_hours'),
    p('The Company reserves the right to deduct from your salary automatically if you are habitually late without proper and valid reason.', 'Punctuality'),

    h('Medical and Dental (Confirmed Staff Only)'),
    p(
      'You can claim only for General Practitioner fee for normal medical consultation and medicine. You are not entitled to claim for any on-going current professional medical fee for any form of existing illness, health care and specialist treatment; reimbursement for dental treatment only on normal check-up and scaling.',
      'Medical Claim / Dental Claim'
    ),

    h('Leaves, Day-off and Medical Leave (Confirmed Staff Only)'),
    p(
      'Your annual leave is twelve (12) working days for every twelve (12) months continuous service you work with the Company or pro-rated thereof. Priority of any leave approval shall be given to reservist training, medical leave, emergency leave, company service job and applicable on a first come first serve basis. In the event your service is required urgently, the approved leave may be cancelled/delayed without compensation. You are allowed to bring forward only a maximum of 3 days balance leave to the following year. Any unused leave shall be forfeited without compensation or notice.',
      'Annual Leave'
    ),
    p('Maximum of 6 days per year for medical leave. All claims must be supported by Medical Certificate and submitted within the next working day.', 'Medical Leave'),
    p('You shall be entitled to apply for maternity leave as per company regulation (1 Month) supported by Marriage Certificate.', 'Maternity Leave (Female Staff Only)'),
    p('Claim is for maximum three (3) working days and only covers death of immediate family members like parents, parent-in-law, siblings, children, and spouse only.', 'Compassionate Leave'),

    h('Business Conduct'),
    p(
      'During your employment with the company and within three (3) years after you leave the Company, you shall not conduct any businesses or activities or work directly with any client on your own or with others such as competitor, principal, vendor, customer, existing or ex-company staff, friends or relations, to pose a direct or indirect competition in any way to the company. If found, the company will take legal action.'
    ),

    h('Termination'),
    p(
      "The termination of service may be served by either party giving a Thirty (30) days' notice in writing or salary in lieu of notice. The company reserves the right to terminate immediately without paying for the following reasons:",
      'Notice of Termination'
    ),
    b([
      'Poor performance and not following management instruction after repeated warnings',
      'Violation of company policies and terms',
      'Fraud, theft, or dishonesty',
      'Harassment or workplace violence',
    ]),
    p('On your last day with the company, you shall return all company properties assigned to you during the term of your employment in good and reasonable condition by signing a checklist on your last day with the company.', 'Company Property'),
    p('The Company may provide you a laptop to conduct Company business activities and not for personal use in any circumstances. You shall not corrupt, destroy or remove from your computer any Operating System, Computer Settings, Application Software, Email Messages or any file contents.', 'Computer'),
    p('You shall hand over all name cards, duplicated files and documents that you have kept outside the company.', 'Files and Documents'),

    h('Breach of Contract'),
    p(
      "At all times (during your employment and 3 years after service termination) you are required to keep all Company information and matters within the Company and not divulge to any unauthorized person within or outside the company. During your employment term, you can be terminated without notice or compensation in lieu of notice for any such breach of agreement or conduct detrimental to the Company's welfare. The Company reserves the right to claim for damages to its business, reputation and namesake.",
      'Confidentiality'
    ),

    h('Agreement'),
    p(
      'This Agreement shall supersede all previous verbal or written understanding between you and the company. In the event of any infringement to this Agreement, the company shall reserve the right to claim against you for all damages including any proceeding costs and expenses. The Company shall reserve the right to amend this existing Agreement or introduce new policy, as and when it deems fit, in the form of an amendment/appendix to be signed.',
      'Revision'
    ),
  ];

  return {
    showLogo: Boolean(data.logoUrl),
    showCompanyNameNextToLogo: !data.hasCustomDocumentLogo,
    companyName: data.companyName,
    logoUrl: data.logoUrl ?? null,
    agreementLabel: `${data.companyName} Agreement No`,
    agreementNo: data.agreementNo,
    dateLabel: 'Date',
    offerDate: data.offerDate,
    detailLines: [
      { key: 'candidateName', label: 'Staff Name', value: data.candidateName },
      { key: 'icNumber', label: 'IC/Passport Number', value: data.icNumber || '-' },
      { key: 'address', label: 'Address', value: data.address || '-' },
      { key: 'subject', label: 'Subject', value: 'Staff Terms and Conditions' },
      { key: 'jobTitle', label: 'Post', value: data.jobTitle },
      { key: 'startDate', label: 'Start date of Employment', value: data.startDate },
    ],
    blocks,
    agreementHeading: 'Agreement between:',
    confirmText:
      '(By my signature, I confirm that I have read, understood and hereby agree to be bound by the Terms and Conditions of this Employment Agreement)',
    signLeftLabel: 'Dated: _______________',
    signRightLabel: `For ${data.companyName}`,
  };
}

/**
 * Syncs quick-form fields onto an existing OfferLetterDoc without overwriting
 * unrelated custom edits made in the full letter editor.
 */
export function syncOfferLetterFields(doc: OfferLetterDoc, data: OfferLetterData): OfferLetterDoc {
  const detailMap: Record<string, string> = {
    candidateName: data.candidateName,
    icNumber: data.icNumber || '-',
    address: data.address || '-',
    jobTitle: data.jobTitle,
    startDate: data.startDate,
  };

  const detailLines = doc.detailLines.map((line) =>
    line.key && line.key in detailMap ? { ...line, value: detailMap[line.key] } : line
  );

  const scope = normalizeScope(data.jobScope, data.jobTitle);
  let hasExtraBlock = false;
  let blocks = doc.blocks
    .map((block) => {
      if (block.id === 'job_scope_bullets') {
        return { ...block, text: scope.join('\n') };
      }
      if (block.id === 'salary') {
        return { ...block, text: formatSalaryLine(data.monthlySalary) };
      }
      if (block.id === 'working_hours') {
        return { ...block, text: formatHoursLine(data.workingHours) };
      }
      if (block.id === 'extra_notes') {
        hasExtraBlock = true;
        return data.extraNotes ? { ...block, text: data.extraNotes } : null;
      }
      return block;
    })
    .filter((b): b is OfferLetterBlock => Boolean(b));

  if (data.extraNotes && !hasExtraBlock) {
    const salaryIdx = blocks.findIndex((b) => b.id === 'salary');
    const extraBlock = p(data.extraNotes, 'Additional Terms / Benefits', 'extra_notes');
    if (salaryIdx >= 0) {
      blocks = [...blocks.slice(0, salaryIdx + 1), extraBlock, ...blocks.slice(salaryIdx + 1)];
    } else {
      blocks = [...blocks, extraBlock];
    }
  }

  return {
    ...doc,
    companyName: data.companyName,
    logoUrl: data.logoUrl ?? doc.logoUrl ?? null,
    agreementNo: data.agreementNo,
    offerDate: data.offerDate,
    detailLines,
    blocks,
  };
}

/**
 * Extracts reusable quick-form defaults (working hours, job scope, extra terms)
 * from a saved OfferLetterDoc template so HR doesn't have to retype them.
 */
export function extractTemplateDefaults(template: OfferLetterDoc): {
  workingHours: string;
  jobScopeText: string;
  extraNotes: string;
} {
  const hoursBlock = template.blocks.find((b) => b.id === 'working_hours');
  const rawHours = hoursBlock?.text || '';
  const hoursMatch = rawHours.match(/^Official working hours is,\s*(.+?)\.?$/i);
  const workingHours = hoursMatch ? hoursMatch[1].trim() : rawHours.trim();

  const scopeBlock = template.blocks.find((b) => b.id === 'job_scope_bullets');
  const extraBlock = template.blocks.find((b) => b.id === 'extra_notes');

  return {
    workingHours: workingHours || 'Monday to Friday: 08:30 to 17:30 hour',
    jobScopeText: scopeBlock?.text || '',
    extraNotes: extraBlock?.text || '',
  };
}

/**
 * Applies a candidate's details onto a saved company OfferLetterDoc template,
 * preserving every custom header label, clause, block, and signature line.
 */
export function applyCandidateToTemplate(template: OfferLetterDoc, data: OfferLetterData): OfferLetterDoc {
  const detailMap: Record<string, string> = {
    candidateName: data.candidateName,
    icNumber: data.icNumber || '-',
    address: data.address || '-',
    jobTitle: data.jobTitle,
    startDate: data.startDate,
  };

  const detailLines = template.detailLines.map((line) =>
    line.key && line.key in detailMap ? { ...line, value: detailMap[line.key] } : { ...line }
  );

  let hasExtraBlock = false;
  let blocks = template.blocks.map((block) => {
    if (block.id === 'job_scope_bullets' && data.jobScope.length > 0) {
      return { ...block, text: data.jobScope.join('\n') };
    }
    if (block.id === 'salary') {
      return { ...block, text: formatSalaryLine(data.monthlySalary) };
    }
    if (block.id === 'working_hours' && data.workingHours.trim()) {
      return { ...block, text: formatHoursLine(data.workingHours) };
    }
    if (block.id === 'extra_notes') {
      hasExtraBlock = true;
      return data.extraNotes ? { ...block, text: data.extraNotes } : { ...block };
    }
    return { ...block };
  });

  if (data.extraNotes && !hasExtraBlock) {
    const salaryIdx = blocks.findIndex((b) => b.id === 'salary');
    const extraBlock = p(data.extraNotes, 'Additional Terms / Benefits', 'extra_notes');
    blocks =
      salaryIdx >= 0
        ? [...blocks.slice(0, salaryIdx + 1), extraBlock, ...blocks.slice(salaryIdx + 1)]
        : [...blocks, extraBlock];
  }

  return {
    ...template,
    companyName: template.companyName || data.companyName,
    logoUrl: data.logoUrl ?? template.logoUrl ?? null,
    agreementNo: data.agreementNo,
    offerDate: data.offerDate,
    detailLines,
    blocks,
  };
}

async function loadLogo(url?: string | null): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!url || typeof document === 'undefined') return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Logo load failed'));
      el.src = url;
    });
    const w = img.naturalWidth || img.width;
    const hgt = img.naturalHeight || img.height;
    if (!w || !hgt) return null;
    const canvas = document.createElement('canvas');
    const maxDim = 480;
    const scale = Math.min(1, maxDim / Math.max(w, hgt));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(hgt * scale));
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, cw, ch);
    return { dataUrl: canvas.toDataURL('image/png'), width: cw, height: ch };
  } catch {
    // A missing logo must never stop the letter from generating.
    return null;
  }
}

/** Renders any (edited) letter to PDF. Async because the company logo is loaded first. */
export async function renderOfferLetterPdf(letter: OfferLetterDoc): Promise<jsPDF> {
  const doc = new jsPDF({ compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const maxWidth = pageWidth - margin * 2;
  let y = 14;

  const ensureSpace = (needed = 12) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  const addHeading = (title: string) => {
    if (!title.trim()) return;
    ensureSpace(14);
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(title, margin, y);
    y += 5;
  };

  const addPara = (text: string, label?: string) => {
    if (!text.trim() && !label?.trim()) return;
    doc.setFontSize(9.5);
    if (label) {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.text(label, margin, y);
      y += 4.5;
    }
    if (text.trim()) {
      doc.setFont('helvetica', 'normal');
      for (const line of doc.splitTextToSize(text, maxWidth) as string[]) {
        ensureSpace(6);
        doc.text(line, margin, y);
        y += 4.5;
      }
    }
    y += 1.5;
  };

  const addBullet = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    (doc.splitTextToSize(text, maxWidth - 6) as string[]).forEach((line, idx) => {
      ensureSpace(6);
      doc.text(idx === 0 ? `•  ${line}` : `   ${line}`, margin + 2, y);
      y += 4.5;
    });
  };

  // Company logo (top-left, preserves aspect ratio) + optional company name
  const logo = letter.showLogo !== false ? await loadLogo(letter.logoUrl) : null;
  if (logo) {
    const maxH = 16;
    const maxW = 90;
    const ratio = logo.width / logo.height;
    let drawH = maxH;
    let drawW = drawH * ratio;
    if (drawW > maxW) {
      drawW = maxW;
      drawH = drawW / ratio;
    }
    const showNameBeside =
      letter.showCompanyNameNextToLogo !== undefined
        ? letter.showCompanyNameNextToLogo
        : ratio < 2.2;
    try {
      doc.addImage(logo.dataUrl, 'PNG', margin, y, drawW, drawH, undefined, 'FAST');
      if (showNameBeside && letter.companyName.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(letter.companyName, margin + drawW + 4, y + drawH / 2 + 1.5);
      }
      y += drawH + 5;
    } catch {
      // ignore unsupported image
    }
  } else if (letter.companyName.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(letter.companyName, margin, y + 4);
    y += 9;
  }

  // Header row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const leftHeader = [letter.agreementLabel, letter.agreementNo].filter((s) => s.trim()).join(': ');
  if (leftHeader) {
    doc.text(leftHeader, margin, y);
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const rightHeader = [letter.dateLabel || 'Date', letter.offerDate].filter((s) => s.trim()).join(': ');
  if (rightHeader) {
    doc.text(rightHeader, pageWidth - margin, y, { align: 'right' });
  }
  y += 5.5;
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Detail lines
  doc.setFontSize(10);
  letter.detailLines.forEach((line, idx) => {
    if (!line.label.trim() && !line.value.trim()) return;
    doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
    const wrapped = doc.splitTextToSize(`${line.label}${line.label ? ': ' : ''}${line.value}`, maxWidth) as string[];
    for (const l of wrapped) {
      ensureSpace(6);
      doc.text(l, margin, y);
      y += 5;
    }
    y += 0.5;
  });
  y += 2;

  // Body blocks
  for (const block of letter.blocks) {
    if (block.type === 'heading') addHeading(block.text);
    else if (block.type === 'bullets') {
      block.text
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach(addBullet);
      y += 2;
    } else addPara(block.text, block.label?.trim() || undefined);
  }

  // Signatures
  ensureSpace(38);
  y += 4;
  if (letter.agreementHeading.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(letter.agreementHeading, margin, y);
    y += 5;
  }
  if (letter.confirmText.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    for (const l of doc.splitTextToSize(letter.confirmText, maxWidth) as string[]) {
      doc.text(l, margin, y);
      y += 4.5;
    }
  }
  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.line(margin, y, margin + 65, y);
  doc.line(pageWidth - margin - 65, y, pageWidth - margin, y);
  y += 5;
  doc.text(letter.signLeftLabel, margin, y);
  doc.text(letter.signRightLabel, pageWidth - margin - 65, y);

  return doc;
}

/** Convenience: default letter → PDF. */
export async function buildOfferLetterPdf(data: OfferLetterData): Promise<jsPDF> {
  return renderOfferLetterPdf(buildDefaultOfferLetter(data));
}
