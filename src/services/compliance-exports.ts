function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function xmlEscape(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface EbupotRowInput {
  nik: string;
  full_name: string;
  npwp_number?: string | null;
  ptkp_status?: string | null;
  months?: number;
  gross: number;
  pension: number;
  tax: number;
}

const PTKP_MAP: Record<string, number> = {
  'TK/0': 54000000,
  'TK/1': 58500000,
  'TK/2': 63000000,
  'TK/3': 67500000,
  'K/0': 58500000,
  'K/1': 63000000,
  'K/2': 67500000,
  'K/3': 72000000,
};

function computeA1Figures(row: EbupotRowInput) {
  const gross = Math.round(Number(row.gross) || 0);
  const pension = Math.round(Number(row.pension) || 0);
  const biayaJabatan = Math.min(Math.round(gross * 0.05), 6000000);
  const neto = Math.max(0, gross - biayaJabatan - pension);
  const ptkpCode = row.ptkp_status || 'TK/0';
  const ptkp = PTKP_MAP[ptkpCode] || PTKP_MAP['TK/0'];
  const pkp = Math.floor(Math.max(0, neto - ptkp) / 1000) * 1000;
  const pph21 = Math.round(Number(row.tax) || 0);
  return { gross, pension, biayaJabatan, neto, ptkpCode, ptkp, pkp, pph21 };
}

export function buildEbupotA1Csv(rows: EbupotRowInput[], year: string, companyNpwp = ''): string {
  const header = [
    'NPWP_PEMOTONG',
    'TAHUN_PAJAK',
    'NIK_KARYAWAN',
    'NAMA_KARYAWAN',
    'NPWP_PENERIMA',
    'PTKP',
    'JUMLAH_BULAN',
    'BRUTO_SETAHUN',
    'BIAYA_JABATAN',
    'IURAN_PENSIUN_JHT',
    'NETO_SETAHUN',
    'NILAI_PTKP',
    'PKP',
    'PPH21_TERPOTONG',
  ].join(',');

  const lines = rows.map((row) => {
    const f = computeA1Figures(row);
    return [
      csvCell(companyNpwp),
      csvCell(year),
      csvCell(row.nik),
      csvCell(row.full_name),
      csvCell(row.npwp_number || '0000000000000000'),
      csvCell(f.ptkpCode),
      csvCell(row.months || 12),
      csvCell(f.gross),
      csvCell(f.biayaJabatan),
      csvCell(f.pension),
      csvCell(f.neto),
      csvCell(f.ptkp),
      csvCell(f.pkp),
      csvCell(f.pph21),
    ].join(',');
  });

  return [header, ...lines].join('\r\n');
}

export function buildEbupotA1Xml(
  rows: EbupotRowInput[],
  year: string,
  companyNpwp = '',
  companyName = 'Company'
): string {
  const items = rows
    .map((row) => {
      const f = computeA1Figures(row);
      return `  <BuktiPotong>
    <TahunPajak>${xmlEscape(year)}</TahunPajak>
    <NIK>${xmlEscape(row.nik)}</NIK>
    <Nama>${xmlEscape(row.full_name)}</Nama>
    <NPWPPenerima>${xmlEscape(row.npwp_number || '0000000000000000')}</NPWPPenerima>
    <StatusPTKP>${xmlEscape(f.ptkpCode)}</StatusPTKP>
    <JumlahBulan>${xmlEscape(row.months || 12)}</JumlahBulan>
    <PenghasilanBruto>${f.gross}</PenghasilanBruto>
    <BiayaJabatan>${f.biayaJabatan}</BiayaJabatan>
    <IuranPensiun>${f.pension}</IuranPensiun>
    <PenghasilanNeto>${f.neto}</PenghasilanNeto>
    <NilaiPTKP>${f.ptkp}</NilaiPTKP>
    <PKP>${f.pkp}</PKP>
    <PPh21Terpotong>${f.pph21}</PPh21Terpotong>
  </BuktiPotong>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<BuktiPotongA1List xmlns="urn:djp:coretax:ebupot21:a1">
  <Pemotong>
    <NPWP>${xmlEscape(companyNpwp)}</NPWP>
    <Nama>${xmlEscape(companyName)}</Nama>
    <TahunPajak>${xmlEscape(year)}</TahunPajak>
  </Pemotong>
  <DaftarBuktiPotong>
${items}
  </DaftarBuktiPotong>
</BuktiPotongA1List>`;
}

export function buildBpjsSippCsv(rows: any[], month: string): string {
  const header = [
    'PERIODE',
    'NIK',
    'NAMA_KARYAWAN',
    'NO_BPJS_TK',
    'NO_BPJS_KES',
    'UPAH_DASAR',
    'JHT_PEGAWAI',
    'JHT_PERUSAHAAN',
    'JP_PEGAWAI',
    'JP_PERUSAHAAN',
    'JKK_PERUSAHAAN',
    'JKM_PERUSAHAAN',
    'BPJS_KES_PEGAWAI',
    'BPJS_KES_PERUSAHAAN',
  ].join(',');

  const lines = rows.map((r) =>
    [
      csvCell(month),
      csvCell(r.nik || r.employee_nik),
      csvCell(r.full_name || r.employee_name),
      csvCell(r.bpjs_tk_number || ''),
      csvCell(r.bpjs_kesehatan_number || ''),
      csvCell(Math.round(Number(r.gross_earnings || r.base_salary || 0))),
      csvCell(Math.round(Number(r.bpjs_jht_employee || 0))),
      csvCell(Math.round(Number(r.bpjs_jht_employer || 0))),
      csvCell(Math.round(Number(r.bpjs_jp_employee || 0))),
      csvCell(Math.round(Number(r.bpjs_jp_employer || 0))),
      csvCell(Math.round(Number(r.bpjs_jkk_employer || 0))),
      csvCell(Math.round(Number(r.bpjs_jkm_employer || 0))),
      csvCell(Math.round(Number(r.bpjs_kes_employee || 0))),
      csvCell(Math.round(Number(r.bpjs_kes_employer || 0))),
    ].join(',')
  );

  return [header, ...lines].join('\r\n');
}

export interface JournalLine {
  accountCode: string;
  accountName: string;
  description: string;
  debit: number;
  credit: number;
}

export function buildPayrollJournalLines(items: any[], periodLabel: string): JournalLine[] {
  let grossTotal = 0;
  let empBpjsTotal = 0;
  let erBpjsTotal = 0;
  let pph21Total = 0;
  let kasbonTotal = 0;
  let netPayTotal = 0;

  for (const it of items) {
    grossTotal += Math.round(Number(it.gross_earnings || 0));
    empBpjsTotal += Math.round(
      Number(it.bpjs_kes_employee || 0) + Number(it.bpjs_jht_employee || 0) + Number(it.bpjs_jp_employee || 0)
    );
    erBpjsTotal += Math.round(
      Number(it.bpjs_kes_employer || 0) +
        Number(it.bpjs_jht_employer || 0) +
        Number(it.bpjs_jp_employer || 0) +
        Number(it.bpjs_jkk_employer || 0) +
        Number(it.bpjs_jkm_employer || 0)
    );
    pph21Total += Math.round(Number(it.pph21_amount || 0));
    kasbonTotal += Math.round(Number(it.kasbon_deduction || 0));
    netPayTotal += Math.round(Number(it.net_pay || 0));
  }

  const bpjsPayable = erBpjsTotal + empBpjsTotal;
  const totalDebit = grossTotal + erBpjsTotal;
  const accountedCredits = netPayTotal + bpjsPayable + pph21Total + kasbonTotal;
  const otherDedOrRounding = totalDebit - accountedCredits;

  const lines: JournalLine[] = [];
  if (grossTotal > 0) {
    lines.push({
      accountCode: '5100',
      accountName: 'Salary & Allowance Expense',
      description: `Payroll Gross Salaries (${periodLabel})`,
      debit: grossTotal,
      credit: 0,
    });
  }
  if (erBpjsTotal > 0) {
    lines.push({
      accountCode: '5110',
      accountName: 'Employer BPJS Contribution Expense',
      description: `Employer BPJS (${periodLabel})`,
      debit: erBpjsTotal,
      credit: 0,
    });
  }
  if (netPayTotal > 0) {
    lines.push({
      accountCode: '2110',
      accountName: 'Payroll Payable / Bank Clearing',
      description: `Net Payroll Disbursement (${periodLabel})`,
      debit: 0,
      credit: netPayTotal,
    });
  }
  if (bpjsPayable > 0) {
    lines.push({
      accountCode: '2120',
      accountName: 'BPJS Payable',
      description: `BPJS Kes & TK Payable (${periodLabel})`,
      debit: 0,
      credit: bpjsPayable,
    });
  }
  if (pph21Total > 0) {
    lines.push({
      accountCode: '2130',
      accountName: 'Income Tax Article 21 Payable',
      description: `PPh 21 Tax Withheld (${periodLabel})`,
      debit: 0,
      credit: pph21Total,
    });
  }
  if (kasbonTotal > 0) {
    lines.push({
      accountCode: '1140',
      accountName: 'Employee Kasbon Receivable',
      description: `Kasbon Payroll Deduction (${periodLabel})`,
      debit: 0,
      credit: kasbonTotal,
    });
  }
  if (otherDedOrRounding > 0) {
    lines.push({
      accountCode: '2190',
      accountName: 'Other Payroll Deductions & Adjustments',
      description: `Late/Absence/Other Deductions (${periodLabel})`,
      debit: 0,
      credit: otherDedOrRounding,
    });
  } else if (otherDedOrRounding < 0) {
    lines.push({
      accountCode: '5190',
      accountName: 'Payroll Rounding & Adjustments',
      description: `Rounding Adjustment (${periodLabel})`,
      debit: Math.abs(otherDedOrRounding),
      credit: 0,
    });
  }

  return lines;
}

export function buildAccountingJournalCsv(
  items: any[],
  format: 'jurnal' | 'accurate' | 'xero',
  periodLabel: string
): string {
  const lines = buildPayrollJournalLines(items, periodLabel);
  const txDate = new Date().toISOString().slice(0, 10);

  if (format === 'xero') {
    const header = '*Narration,*Date,Description,*AccountCode,*TaxType,*Amount';
    const rows = lines.map((l) => {
      const signedAmount = l.debit > 0 ? l.debit : -l.credit;
      return [
        csvCell(`Payroll ${periodLabel}`),
        csvCell(txDate),
        csvCell(l.description),
        csvCell(l.accountCode),
        csvCell('Tax Exempt (0%)'),
        csvCell(signedAmount),
      ].join(',');
    });
    return [header, ...rows].join('\r\n');
  }

  if (format === 'accurate') {
    const header = 'TRANSNO,TRANSDATE,DESCRIPTION,GLACCOUNT,ACCOUNTNAME,DEBIT,CREDIT';
    const rows = lines.map((l) =>
      [
        csvCell(`JV-PAY-${periodLabel}`),
        csvCell(txDate),
        csvCell(l.description),
        csvCell(l.accountCode),
        csvCell(l.accountName),
        csvCell(l.debit),
        csvCell(l.credit),
      ].join(',')
    );
    return [header, ...rows].join('\r\n');
  }

  // Default: Jurnal.id format
  const header = '*Transaction No,*Transaction Date,*Account Code,Account Name,Description,*Debit,*Credit';
  const rows = lines.map((l) =>
    [
      csvCell(`JV-PAY-${periodLabel}`),
      csvCell(txDate),
      csvCell(l.accountCode),
      csvCell(l.accountName),
      csvCell(l.description),
      csvCell(l.debit),
      csvCell(l.credit),
    ].join(',')
  );
  return [header, ...rows].join('\r\n');
}
