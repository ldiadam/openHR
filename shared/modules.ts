export type ToggleableModuleId =
  | 'attendance'
  | 'leave'
  | 'shifts'
  | 'payroll'
  | 'claims'
  | 'petty_cash'
  | 'purchase_requests'
  | 'office_expenses'
  | 'tasks'
  | 'announcements'
  | 'assets'
  | 'offboarding'
  | 'performance'
  | 'recruitment'
  | 'directory'
  | 'disciplinary'
  | 'training'
  | 'benefits'
  | 'feed'
  | 'surveys'
  | 'helpdesk'
  | 'timesheets'
  | 'travel'
  | 'signing'
  | 'reports'
  | 'purelymail';

export type LeaveWorkflowMode = 'three_stage' | 'simple';
export type TaskReferencePreset = 'none' | 'project' | 'maritime' | 'custom';

export const TASK_REFERENCE_PRESETS: Record<Exclude<TaskReferencePreset, 'custom'>, string[]> = {
  none: [],
  project: ['Client', 'Project / Job Code'],
  maritime: ['Vessel Name', 'Company Name', 'IMO', 'Call Sign'],
};

export interface ModulesConfig {
  attendance: boolean;
  leave: boolean;
  shifts: boolean;
  payroll: boolean;
  claims: boolean;
  petty_cash: boolean;
  purchase_requests: boolean;
  office_expenses: boolean;
  tasks: boolean;
  announcements: boolean;
  assets: boolean;
  offboarding: boolean;
  performance: boolean;
  recruitment: boolean;
  directory: boolean;
  disciplinary: boolean;
  training: boolean;
  benefits: boolean;
  feed: boolean;
  surveys: boolean;
  helpdesk: boolean;
  timesheets: boolean;
  travel: boolean;
  signing: boolean;
  reports: boolean;
  purelymail: boolean;
  leave_workflow: LeaveWorkflowMode;
  task_reference_preset: TaskReferencePreset;
  task_reference_fields: string[];
  template_currency_symbol: string;
  template_prepared_by: string;
  template_checked_by: string;
  template_approved_by: string;
}

export interface ModuleDefinition {
  id: ToggleableModuleId;
  nameId: string;
  nameEn: string;
  descId: string;
  descEn: string;
  defaultEnabled: boolean;
  requiresExternalCreds?: string;
}

export const MODULE_DEFINITIONS: ModuleDefinition[] = [
  {
    id: 'attendance',
    nameId: 'Presensi & GPS',
    nameEn: 'Attendance & GPS',
    descId: 'Clock-in/out selfie, geofence kantor, dan koreksi kehadiran.',
    descEn: 'Selfie clock-in/out, office geofencing, and attendance corrections.',
    defaultEnabled: true,
  },
  {
    id: 'leave',
    nameId: 'Cuti & Izin',
    nameEn: 'Leave & Absence',
    descId: 'Pengajuan cuti, saldo cuti tahunan, hari libur, dan persetujuan.',
    descEn: 'Leave requests, annual balances, holidays, and approvals.',
    defaultEnabled: true,
  },
  {
    id: 'shifts',
    nameId: 'Shift & Jadwal',
    nameEn: 'Shifts & Schedules',
    descId: 'Pola jam kerja dan penugasan jadwal karyawan.',
    descEn: 'Working hour patterns and employee shift assignments.',
    defaultEnabled: true,
  },
  {
    id: 'payroll',
    nameId: 'Penggajian (Payroll)',
    nameEn: 'Payroll & Payslips',
    descId: 'Kalkulasi gaji, BPJS, PPh 21 TER, THR, dan slip gaji PDF.',
    descEn: 'Salary runs, BPJS, PPh 21 TER, THR, and PDF payslips.',
    defaultEnabled: true,
  },
  {
    id: 'claims',
    nameId: 'Klaim Biaya & Kasbon',
    nameEn: 'Expense Claims & Kasbon',
    descId: 'Reimbursement, kasbon karyawan, dan ekspor Claim Sheet Excel/PDF.',
    descEn: 'Reimbursements, employee loans, and Claim Sheet Excel/PDF exports.',
    defaultEnabled: true,
  },
  {
    id: 'petty_cash',
    nameId: 'Petty Cash Bulanan',
    nameEn: 'Monthly Petty Cash',
    descId: 'Dana operasional, catat pengeluaran, lampiran Excel, dan laporan PDF + QR.',
    descEn: 'Operational float, expense tracking, Excel attachments, and QR-verified PDF.',
    defaultEnabled: true,
  },
  {
    id: 'office_expenses',
    nameId: 'Perencana Biaya Kantor',
    nameEn: 'Office Expense Planner',
    descId: 'Tagihan rutin bulanan kantor (sewa, listrik, internet, SaaS) & pelacakan pembayaran.',
    descEn: 'Recurring monthly office bills (rent, utilities, internet, SaaS) & payment tracking.',
    defaultEnabled: true,
  },
  {
    id: 'purchase_requests',
    nameId: 'Permintaan Pembelian (PR)',
    nameEn: 'Purchase Requests (PR)',
    descId: 'Pengajuan persetujuan pembelian barang/jasa sebelum dibeli, lengkap dengan ekspor Excel.',
    descEn: 'Pre-purchase approval requests with itemized quotes and Excel export.',
    defaultEnabled: true,
  },
  {
    id: 'tasks',
    nameId: 'Tugas & Alur Kerja (TMS)',
    nameEn: 'Tasks & Workflow (TMS)',
    descId: 'Penugasan tugas, serah-terima, penjadwalan ulang, eskalasi pengingat, dan persetujuan.',
    descEn: 'Task assignments, handovers, rescheduling, reminder escalations, and approvals.',
    defaultEnabled: true,
  },
  {
    id: 'announcements',
    nameId: 'Pengumuman & Kebijakan',
    nameEn: 'Announcements & Policies',
    descId: 'Memo perusahaan, dokumen SOP/kebijakan, dan pelacakan konfirmasi baca karyawan.',
    descEn: 'Company memos, SOP/policy documents, and employee read-acknowledgment tracking.',
    defaultEnabled: true,
  },
  {
    id: 'assets',
    nameId: 'Aset & Inventaris',
    nameEn: 'Asset & Inventory',
    descId: 'Pelacakan laptop, ponsel, kunci, dan perlengkapan kerja yang dipinjamkan ke karyawan.',
    descEn: 'Track company laptops, phones, access cards, and equipment assigned to staff.',
    defaultEnabled: true,
  },
  {
    id: 'offboarding',
    nameId: 'Offboarding & Clearance',
    nameEn: 'Offboarding & Clearance',
    descId: 'Alur keluar karyawan, cek pengembalian aset, tugas terbuka, kasbon, dan wawancara keluar.',
    descEn: 'Structured exit workflow checking unreturned assets, open tasks, and kasbon balance.',
    defaultEnabled: true,
  },
  {
    id: 'performance',
    nameId: 'Kinerja & Penilaian (KPI)',
    nameEn: 'Performance & Appraisals',
    descId: 'Siklus penilaian masa percobaan/tahunan, target KPI/OKR, serta evaluasi diri & manajer.',
    descEn: 'Probation/annual review cycles, KPI/OKR goals, and self & manager evaluations.',
    defaultEnabled: true,
  },
  {
    id: 'recruitment',
    nameId: 'Rekrutmen & Onboarding',
    nameEn: 'Recruitment & Onboarding',
    descId: 'Lowongan kerja, pipeline kandidat, catatan wawancara, konversi ke karyawan, dan onboarding.',
    descEn: 'Job openings, candidate pipeline, interview notes, 1-click hire, and onboarding checklist.',
    defaultEnabled: true,
  },
  {
    id: 'directory',
    nameId: 'Direktori & Perayaan',
    nameEn: 'Directory & Celebrations',
    descId: 'Direktori kontak karyawan, kartu ID digital, ulang tahun, dan anniversary kerja.',
    descEn: 'Staff directory, digital ID cards, upcoming birthdays, and work anniversaries.',
    defaultEnabled: true,
  },
  {
    id: 'disciplinary',
    nameId: 'Disipliner & SP1–SP3',
    nameEn: 'Disciplinary & Warnings',
    descId: 'Catatan surat peringatan (SP1/SP2/SP3), masa berlaku, dan lampiran bukti.',
    descEn: 'Warning letter tracking (Verbal, SP1–SP3), validity periods, and evidence.',
    defaultEnabled: true,
  },
  {
    id: 'training',
    nameId: 'Pelatihan & Sertifikasi',
    nameEn: 'Training & Certifications',
    descId: 'Program pelatihan karyawan, kehadiran, dan pengingat masa berlaku sertifikat K3/profesi.',
    descEn: 'Training programs, participant progress, and compliance certificate expiry tracking.',
    defaultEnabled: true,
  },
  {
    id: 'benefits',
    nameId: 'Plafon Benefit & Medis',
    nameEn: 'Benefit & Medical Plans',
    descId: 'Batas plafon klaim kesehatan, kacamata, dan benefit tahunan per karyawan/level.',
    descEn: 'Annual medical, optical, and wellness claim allowances integrated with reimbursements.',
    defaultEnabled: true,
  },
  {
    id: 'feed',
    nameId: 'Sosial Media & Kudos Internal',
    nameEn: 'Social Feed & Kudos',
    descId: 'Feed komunitas internal perusahaan, postingan foto, reaksi, komentar, dan apresiasi rekan.',
    descEn: 'Internal company feed with posts, photos, reactions, comments, and peer kudos badges.',
    defaultEnabled: true,
  },
  {
    id: 'surveys',
    nameId: 'Survei & Polling (eNPS)',
    nameEn: 'Pulse Surveys & Polls',
    descId: 'Polling cepat dan survei eNPS berkala (termasuk mode anonim) beserta analitik.',
    descEn: 'Quick team polls and periodic pulse/eNPS surveys with anonymous response support.',
    defaultEnabled: true,
  },
  {
    id: 'helpdesk',
    nameId: 'Tiket Bantuan (Helpdesk)',
    nameEn: 'HR / IT Helpdesk',
    descId: 'Sistem tiket permintaan bantuan karyawan ke tim HR, Finance, dan IT dengan SLA.',
    descEn: 'Internal HR, Payroll, and IT support ticketing with SLA targets and reply threads.',
    defaultEnabled: true,
  },
  {
    id: 'timesheets',
    nameId: 'Timesheet Proyek',
    nameEn: 'Project Timesheets',
    descId: 'Pencatatan jam kerja per proyek/klien dan pelaporan jam billable.',
    descEn: 'Weekly project/client time tracking grids, manager approval, and billable exports.',
    defaultEnabled: true,
  },
  {
    id: 'travel',
    nameId: 'Perjalanan Dinas (SPPD)',
    nameEn: 'Business Travel (SPPD)',
    descId: 'Pengajuan perjalanan dinas, uang saku harian (per diem), dan penyelesaian biaya.',
    descEn: 'Travel requests, automated daily per diem calculations, and post-trip settlement.',
    defaultEnabled: true,
  },
  {
    id: 'signing',
    nameId: 'Dokumen & Tanda Tangan',
    nameEn: 'Documents & E-Signing',
    descId: 'Template surat, kontrak kerja, dan tanda tangan digital DocuSeal (perlu kredensial eksternal).',
    descEn: 'Document templates, contracts, and DocuSeal e-signatures (requires external credentials).',
    defaultEnabled: false,
    requiresExternalCreds: 'DocuSeal (DOCUSEAL_URL & DOCUSEAL_API_TOKEN)',
  },
  {
    id: 'reports',
    nameId: 'Laporan & Ekspor',
    nameEn: 'Reports & Exports',
    descId: 'Pusat ekspor Excel rekap absensi, payroll, BPJS, dan pajak.',
    descEn: 'Centralized Excel exports for attendance, payroll, BPJS, and tax.',
    defaultEnabled: true,
  },
  {
    id: 'purelymail',
    nameId: 'Purelymail Mailbox API (Opsional)',
    nameEn: 'Purelymail Mailbox API (Optional)',
    descId: 'Opsional: buat kotak surat email karyawan otomatis via Purelymail API v0. Pengiriman email SMTP dikonfigurasi terpisah.',
    descEn: 'Optional: auto-provision company mailboxes via Purelymail API v0. SMTP email delivery is configured separately.',
    defaultEnabled: false,
    requiresExternalCreds: 'Purelymail API Token',
  },
];

export const DEFAULT_MODULES_CONFIG: ModulesConfig = {
  attendance: true,
  leave: true,
  shifts: true,
  payroll: true,
  claims: true,
  petty_cash: true,
  purchase_requests: true,
  office_expenses: true,
  tasks: true,
  announcements: true,
  assets: true,
  offboarding: true,
  performance: true,
  recruitment: true,
  directory: true,
  disciplinary: true,
  training: true,
  benefits: true,
  feed: true,
  surveys: true,
  helpdesk: true,
  timesheets: true,
  travel: true,
  signing: false,
  reports: true,
  purelymail: false,
  leave_workflow: 'three_stage',
  task_reference_preset: 'none',
  task_reference_fields: [],
  template_currency_symbol: 'Rp',
  template_prepared_by: 'PREPARED BY',
  template_checked_by: 'CHECKED BY',
  template_approved_by: 'APPROVED BY',
};

function parseTaskReferenceFields(preset: TaskReferencePreset, rawFields: unknown): string[] {
  if (preset !== 'custom') {
    return [...TASK_REFERENCE_PRESETS[preset]];
  }
  if (!Array.isArray(rawFields)) return [];
  return rawFields
    .map((f) => (typeof f === 'string' ? f.trim().slice(0, 40) : ''))
    .filter(Boolean)
    .slice(0, 8);
}

export function hasPurelymailConfig(
  env?: { PURELYMAIL_API_TOKEN?: string; PURELYMAIL_DOMAIN?: string } | null,
  comp?: { purelymail_api_token?: string | null; purelymail_domain?: string | null } | null
): boolean {
  if (comp?.purelymail_api_token?.trim() || env?.PURELYMAIL_API_TOKEN?.trim()) {
    return true;
  }
  const dbDomain = comp?.purelymail_domain?.trim();
  if (dbDomain && dbDomain !== 'company.id') return true;
  const envDomain = env?.PURELYMAIL_DOMAIN?.trim();
  if (envDomain && envDomain !== 'company.id') return true;
  return false;
}

export function parseModulesConfig(
  raw?: string | Record<string, unknown> | null,
  opts?: { hasDocuSealCreds?: boolean; hasPurelymailCreds?: boolean }
): ModulesConfig {
  const defaultSigning = opts?.hasDocuSealCreds === true;
  const defaultPurelymail = opts?.hasPurelymailCreds === true;
  if (!raw) {
    return { ...DEFAULT_MODULES_CONFIG, signing: defaultSigning, purelymail: defaultPurelymail };
  }
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_MODULES_CONFIG, signing: defaultSigning, purelymail: defaultPurelymail };
    }
    const cleanStr = (v: unknown, fallback: string) =>
      typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : fallback;
    const rawPreset = parsed.task_reference_preset;
    const taskPreset: TaskReferencePreset =
      rawPreset === 'project' || rawPreset === 'maritime' || rawPreset === 'custom'
        ? rawPreset
        : 'none';
    return {
      attendance: parsed.attendance !== false,
      leave: parsed.leave !== false,
      shifts: parsed.shifts !== false,
      payroll: parsed.payroll !== false,
      claims: parsed.claims !== false,
      petty_cash: parsed.petty_cash !== false,
      purchase_requests: parsed.purchase_requests !== false,
      office_expenses: parsed.office_expenses !== false,
      tasks: parsed.tasks !== false,
      announcements: parsed.announcements !== false,
      assets: parsed.assets !== false,
      offboarding: parsed.offboarding !== false,
      performance: parsed.performance !== false,
      recruitment: parsed.recruitment !== false,
      directory: parsed.directory !== false,
      disciplinary: parsed.disciplinary !== false,
      training: parsed.training !== false,
      benefits: parsed.benefits !== false,
      feed: parsed.feed !== false,
      surveys: parsed.surveys !== false,
      helpdesk: parsed.helpdesk !== false,
      timesheets: parsed.timesheets !== false,
      travel: parsed.travel !== false,
      signing: typeof parsed.signing === 'boolean' ? parsed.signing : defaultSigning,
      reports: parsed.reports !== false,
      purelymail: typeof parsed.purelymail === 'boolean' ? parsed.purelymail : defaultPurelymail,
      leave_workflow: parsed.leave_workflow === 'simple' ? 'simple' : 'three_stage',
      task_reference_preset: taskPreset,
      task_reference_fields: parseTaskReferenceFields(taskPreset, parsed.task_reference_fields),
      template_currency_symbol: cleanStr(parsed.template_currency_symbol, 'Rp'),
      template_prepared_by: cleanStr(parsed.template_prepared_by, 'PREPARED BY'),
      template_checked_by: cleanStr(parsed.template_checked_by, 'CHECKED BY'),
      template_approved_by: cleanStr(parsed.template_approved_by, 'APPROVED BY'),
    };
  } catch {
    return { ...DEFAULT_MODULES_CONFIG, signing: defaultSigning, purelymail: defaultPurelymail };
  }
}
